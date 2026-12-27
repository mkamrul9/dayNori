import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import type { DaynoriApiClient } from '@daynori/api-client';
import type { FileItem, Folder } from '@daynori/contracts';
import {
  colors,
  toneOf,
  tones,
  TONE_NAMES,
  type ThemeMode,
  type ToneName,
} from '@daynori/design-tokens';
import {
  fileLook,
  FOLDER_ICON_CHOICES,
  FOLDER_TEMPLATES,
  folderTrail,
  MAX_FOLDER_DEPTH,
  uniqueFolderName,
  uploadProblem,
  UPLOAD_TYPES,
  uploadType,
  type FolderTemplate,
} from '@daynori/domain';
import {
  Icon,
  MobileButton,
  MobileFilePreviewSheet,
  MobileModalSheet,
  MobileTextField,
} from '@daynori/ui-mobile';
import { useServiceCapabilities } from '../config/capabilities';

export interface FilesViewProps {
  themeMode: ThemeMode;
  apiClient: DaynoriApiClient;
  workspaceId: string;
  onClose: () => void;
}

interface FileRow {
  id: string;
  name: string;
  folderId: string | null;
}

interface FolderDraft {
  folder: Folder | null;
  name: string;
  color: ToneName;
  icon: string;
}

/** Private folders for papers and photos, with names, colours and icons the person chooses. */
export function FilesView({ themeMode, apiClient, workspaceId, onClose }: FilesViewProps) {
  const palette = colors[themeMode];
  const { width } = useWindowDimensions();
  const capabilities = useServiceCapabilities(apiClient);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<FileRow[]>([]);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<FolderDraft | null>(null);
  const [removing, setRemoving] = useState<Folder | null>(null);
  const [preview, setPreview] = useState<FileItem | null>(null);

  const load = useCallback(async () => {
    try {
      const folderList = await apiClient.listFolders(workspaceId);
      const rows: FileRow[] = [];
      let cursor: string | undefined;
      do {
        const page = await apiClient.listItems(workspaceId, { kind: 'file', limit: 100, cursor });
        for (const item of page.data)
          rows.push({ id: item.id, name: item.name ?? 'File', folderId: item.folderId });
        cursor = page.meta.cursor || undefined;
      } while (cursor);
      setFolders(folderList.data.filter((folder) => !folder.deletedAt && !folder.isArchived));
      setFiles(rows);
      setState('ready');
    } catch {
      setState('failed');
    }
  }, [apiClient, workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const trail = useMemo(() => folderTrail(folders, folderId), [folders, folderId]);
  const current = trail.at(-1) ?? null;
  const parentId = current?.id ?? null;
  const goUp = useCallback(() => {
    if (current) setFolderId(current.parentId);
    else onClose();
  }, [current, onClose]);

  // Registered after the app's own handler, so Back leaves a folder before leaving Files.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      goUp();
      return true;
    });
    return () => subscription.remove();
  }, [goUp]);

  const shownFolders = folders.filter((folder) => folder.parentId === parentId);
  const shownFiles = files.filter((file) => file.folderId === parentId);
  const previewFolderId = files.find((file) => file.id === preview?.id)?.folderId;
  const previewFolder = folders.find((folder) => folder.id === previewFolderId);
  const siblingNames = (except?: string) =>
    shownFolders.filter((folder) => folder.id !== except).map((folder) => folder.name);
  const isFirstVisit = state === 'ready' && folders.length === 0 && files.length === 0;
  const columns = width >= 700 ? 4 : 2;
  const cardWidth = `${100 / columns - 2}%` as const;

  const run = async (work: () => Promise<string>, problem: string) => {
    if (busy) return;
    setBusy(true);
    try {
      setMessage(await work());
    } catch (error) {
      console.warn('[Files]', error);
      setMessage(problem);
    } finally {
      await load();
      setBusy(false);
    }
  };

  const addFiles = () =>
    run(async () => {
      const picked = await DocumentPicker.getDocumentAsync({
        multiple: true,
        type: [...UPLOAD_TYPES],
        copyToCacheDirectory: true,
      });
      if (picked.canceled) return '';
      let added = 0;
      const problems: string[] = [];
      for (const asset of picked.assets) {
        const file = { name: asset.name, type: asset.mimeType, size: asset.size ?? 0 };
        const problem = uploadProblem(file);
        if (problem) {
          problems.push(`${file.name}: ${problem}`);
        } else {
          setMessage(`Adding ${file.name}…`);
          try {
            await sendFile(apiClient, workspaceId, parentId, file, asset.uri);
            added += 1;
          } catch (error) {
            console.warn('[Files] upload', error);
            problems.push(
              error instanceof StorageFull
                ? `${file.name}: file storage is full. Delete some files, then try again.`
                : `${file.name}: the upload did not finish.`
            );
          }
        }
        // The picker leaves a copy behind; a private paper should not stay in the cache.
        await FileSystem.deleteAsync(asset.uri, { idempotent: true });
      }
      const done = added === 1 ? 'File added.' : added ? `${added} files added.` : '';
      return [done, ...problems].filter(Boolean).join('\n');
    }, 'The files could not be added. Check your connection.');

  const addTemplate = (template: FolderTemplate) =>
    run(async () => {
      const parent = await apiClient.createFolder(workspaceId, {
        name: uniqueFolderName(template.name, siblingNames()),
        color: template.color,
        icon: template.icon,
        securityScope: 'standard',
      });
      for (const name of template.children)
        await apiClient.createFolder(workspaceId, {
          name,
          parentId: parent.data.id,
          color: template.color,
          icon: 'folder',
          securityScope: 'standard',
        });
      return `${parent.data.name} is ready. Rename anything you like.`;
    }, 'The folder could not be created. Check your connection.');

  const saveFolder = () => {
    if (!draft?.name.trim()) return;
    const { folder, color, icon } = draft;
    const name = uniqueFolderName(draft.name, siblingNames(folder?.id));
    void run(async () => {
      if (folder)
        await apiClient.updateFolder(workspaceId, folder.id, {
          name,
          color,
          icon,
          baseRevision: folder.revision,
        });
      else
        await apiClient.createFolder(workspaceId, {
          name,
          parentId,
          color,
          icon,
          securityScope: 'standard',
        });
      setDraft(null);
      return folder ? 'Folder updated.' : `${name} created.`;
    }, 'The folder could not be saved. It may have changed on another device.');
  };

  const removeFolder = (folder: Folder) =>
    run(async () => {
      await apiClient.trashFolder(workspaceId, folder.id, {
        policy: 'preserve_to_parent',
        baseRevision: folder.revision,
      });
      if (folder.id === folderId) setFolderId(folder.parentId);
      setRemoving(null);
      return `${folder.name} removed. Its files were kept.`;
    }, 'The folder could not be removed. Try again.');

  const editFolder = (folder: Folder) =>
    setDraft({
      folder,
      name: folder.name,
      color: toneOf(folder.color),
      icon: folder.icon ?? 'folder',
    });

  const card = (
    key: string,
    look: { color: string | null; icon: string },
    title: string,
    detail: string,
    onPress: () => void,
    folder?: Folder
  ) => {
    const tone = tones[toneOf(look.color)][themeMode];
    return (
      <View key={key} style={{ width: cardWidth }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title}. ${detail}`}
          accessibilityHint={folder ? 'Press and hold to customise' : undefined}
          disabled={busy}
          onPress={onPress}
          onLongPress={folder ? () => editFolder(folder) : undefined}
          style={({ pressed }) => [
            styles.card,
            { backgroundColor: tone.soft, transform: [{ scale: pressed ? 0.96 : 1 }] },
          ]}
        >
          <View style={[styles.chip, { backgroundColor: tone.solid }]}>
            <Icon name={look.icon} color={onSolid(toneOf(look.color))} size={22} />
          </View>
          <Text style={[styles.cardTitle, { color: tone.ink }]}>{title}</Text>
          <Text style={{ color: tone.ink, fontSize: 13 }}>{detail}</Text>
        </Pressable>
        {folder && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Customise ${title}`}
            onPress={() => editFolder(folder)}
            style={styles.cardEdit}
          >
            <Icon name="edit" size={16} color={tone.ink} />
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <View style={{ flex: 1 }} testID="files-view">
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.head}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={current ? 'Back to the folder above' : 'Close Files'}
            onPress={goUp}
            style={styles.back}
          >
            <Icon name="chevron-left" size={24} />
          </Pressable>
          <Text accessibilityRole="header" style={[styles.title, { color: palette.text.primary }]}>
            {current?.name ?? 'Files'}
          </Text>
          {current && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Customise ${current.name}`}
              onPress={() => editFolder(current)}
              style={styles.back}
            >
              <Icon name="edit" size={20} />
            </Pressable>
          )}
        </View>
        <View style={styles.actions}>
          <MobileButton
            themeMode={themeMode}
            testID="files-add"
            disabled={!capabilities.files || busy}
            onPress={() => void addFiles()}
          >
            Add files
          </MobileButton>
          <MobileButton
            variant="subtle"
            themeMode={themeMode}
            testID="files-new-folder"
            disabled={busy || trail.length >= MAX_FOLDER_DEPTH}
            onPress={() => setDraft({ folder: null, name: '', color: 'blue', icon: 'folder' })}
          >
            New folder
          </MobileButton>
        </View>
        {!capabilities.files && (
          <Text style={{ color: palette.text.secondary }}>
            File storage isn’t connected on this server yet. You can set up your folders now.
          </Text>
        )}
        {message ? (
          <Text accessibilityLiveRegion="polite" style={{ color: palette.text.secondary }}>
            {message}
          </Text>
        ) : null}

        {state === 'loading' && <ActivityIndicator color={palette.action.primary} size="large" />}
        {state === 'failed' && (
          <View style={{ gap: 12, alignItems: 'flex-start' }}>
            <Text accessibilityRole="alert" style={{ color: palette.text.primary, fontSize: 16 }}>
              Your files couldn’t be loaded. Check your connection.
            </Text>
            <MobileButton variant="secondary" themeMode={themeMode} onPress={() => void load()}>
              Try again
            </MobileButton>
          </View>
        )}
        {isFirstVisit && (
          <>
            <Text style={[styles.heading, { color: palette.text.primary }]}>
              Pick what you need to keep
            </Text>
            <View style={styles.grid}>
              {FOLDER_TEMPLATES.map((template) =>
                card(
                  template.id,
                  template,
                  template.name,
                  template.description,
                  () => void addTemplate(template)
                )
              )}
            </View>
          </>
        )}
        <View style={styles.grid}>
          {shownFolders.map((folder) => {
            const count =
              files.filter((file) => file.folderId === folder.id).length +
              folders.filter((child) => child.parentId === folder.id).length;
            return card(
              folder.id,
              { color: folder.color ?? null, icon: folder.icon ?? 'folder' },
              folder.name,
              count === 1 ? '1 item' : `${count} items`,
              () => setFolderId(folder.id),
              folder
            );
          })}
        </View>
        {shownFiles.map((file) => {
          const look = fileLook(file.name);
          const tone = tones[toneOf(look.tone)][themeMode];
          return (
            <Pressable
              key={file.id}
              accessibilityRole="button"
              accessibilityLabel={`Open ${file.name}`}
              onPress={() =>
                void apiClient
                  .getFileMetadata(workspaceId, file.id)
                  .then(({ data }) => setPreview(data))
                  .catch(() => setMessage('This file could not be opened.'))
              }
              style={({ pressed }) => [
                styles.file,
                { backgroundColor: pressed ? palette.surfaceRaised : palette.surface },
              ]}
            >
              <View style={[styles.chip, { backgroundColor: tone.soft }]}>
                <Icon name={look.icon} color={tone.ink} />
              </View>
              <Text style={[styles.fileName, { color: palette.text.primary }]} numberOfLines={2}>
                {file.name}
              </Text>
              <Icon name="chevron-right" size={18} color={palette.text.muted} />
            </Pressable>
          );
        })}
        {state === 'ready' && !isFirstVisit && !shownFiles.length && !shownFolders.length && (
          <Text style={{ color: palette.text.secondary, fontSize: 16 }}>
            Nothing here yet. Add files or a folder.
          </Text>
        )}
      </ScrollView>

      <MobileModalSheet
        visible={draft !== null}
        onClose={() => setDraft(null)}
        title={draft?.folder ? 'Customise folder' : 'New folder'}
        themeMode={themeMode}
      >
        {draft && (
          <View style={{ gap: 16 }}>
            <MobileTextField
              label="Name"
              value={draft.name}
              maxLength={120}
              onChangeText={(name) => setDraft({ ...draft, name })}
              themeMode={themeMode}
            />
            <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel="Colour">
              {TONE_NAMES.map((name) => (
                <Pressable
                  key={name}
                  accessibilityRole="radio"
                  accessibilityLabel={name}
                  accessibilityState={{ checked: draft.color === name }}
                  onPress={() => setDraft({ ...draft, color: name })}
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: tones[name][themeMode].solid,
                      borderColor: draft.color === name ? palette.text.primary : 'transparent',
                    },
                  ]}
                />
              ))}
            </View>
            <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel="Icon">
              {FOLDER_ICON_CHOICES.map((name) => {
                const chosen = draft.icon === name;
                return (
                  <Pressable
                    key={name}
                    accessibilityRole="radio"
                    accessibilityLabel={name.replace('-', ' ')}
                    accessibilityState={{ checked: chosen }}
                    onPress={() => setDraft({ ...draft, icon: name })}
                    style={[
                      styles.iconChoice,
                      {
                        backgroundColor: chosen
                          ? tones[draft.color][themeMode].solid
                          : palette.surfaceRaised,
                      },
                    ]}
                  >
                    <Icon
                      name={name}
                      color={chosen ? onSolid(draft.color) : palette.text.secondary}
                    />
                  </Pressable>
                );
              })}
            </View>
            <MobileButton
              themeMode={themeMode}
              disabled={busy || !draft.name.trim()}
              onPress={saveFolder}
            >
              {draft.folder ? 'Save' : 'Create folder'}
            </MobileButton>
            {draft.folder && (
              <MobileButton
                variant="secondary"
                themeMode={themeMode}
                onPress={() => {
                  setRemoving(draft.folder);
                  setDraft(null);
                }}
              >
                Remove folder
              </MobileButton>
            )}
          </View>
        )}
      </MobileModalSheet>

      <MobileModalSheet
        visible={removing !== null}
        onClose={() => setRemoving(null)}
        title={`Remove ${removing?.name ?? 'folder'}?`}
        themeMode={themeMode}
      >
        <View style={{ gap: 12 }}>
          <Text style={{ color: palette.text.primary, fontSize: 16, lineHeight: 23 }}>
            Everything inside moves up one level. No files are deleted.
          </Text>
          <MobileButton
            themeMode={themeMode}
            disabled={busy}
            onPress={() => removing && void removeFolder(removing)}
          >
            Remove folder
          </MobileButton>
          <MobileButton variant="secondary" themeMode={themeMode} onPress={() => setRemoving(null)}>
            Keep folder
          </MobileButton>
        </View>
      </MobileModalSheet>

      <MobileFilePreviewSheet
        visible={preview !== null}
        onClose={() => setPreview(null)}
        themeMode={themeMode}
        file={
          preview && {
            ...preview,
            version: Number(preview.version) || 1,
            folderName: previewFolder?.name ?? null,
          }
        }
        onRequestDownloadUrl={async (file) =>
          (await apiClient.getFileDownloadCapability(workspaceId, file.id)).data.downloadUrl
        }
        onDelete={async (file) => {
          await apiClient.deleteFile(workspaceId, file.id);
          setPreview(null);
          setMessage(`${file.fileName} deleted.`);
          await load();
        }}
      />
    </View>
  );
}

/** White is too faint on yellow. */
const onSolid = (tone: ToneName) => (tone === 'sun' ? '#3D2A00' : '#FFFFFF');

class StorageFull extends Error {}

async function sendFile(
  apiClient: DaynoriApiClient,
  workspaceId: string,
  folderId: string | null,
  file: { name: string; type?: string; size: number },
  uri: string
): Promise<void> {
  const { data: reservation } = await apiClient.reserveFileUpload(workspaceId, {
    fileName: file.name,
    declaredMimeType: uploadType(file) ?? 'application/octet-stream',
    declaredBytes: file.size,
    folderId: folderId ?? undefined,
  });
  try {
    // Streams from disk, so a large scan never has to fit in the app's memory.
    const sent = await FileSystem.uploadAsync(reservation.uploadUrl, uri, {
      httpMethod: 'PUT',
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: reservation.headers,
    });
    if (sent.status === 507) throw new StorageFull();
    if (sent.status < 200 || sent.status >= 300) throw new Error(`Upload HTTP ${sent.status}`);
    const { data } = await apiClient.finalizeFileUpload(workspaceId, reservation.reservationId, {});
    if (data.status !== 'verified') throw new Error('The file did not pass the safety check');
  } catch (error) {
    // Give the reserved space back now; if this also fails it expires by itself.
    await apiClient
      .cancelFileUploadReservation(workspaceId, reservation.reservationId)
      .catch(() => undefined);
    throw error;
  }
}

const styles = StyleSheet.create({
  page: {
    padding: 16,
    paddingBottom: 120,
    gap: 16,
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  back: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 32, fontWeight: '800', letterSpacing: -1 },
  heading: { fontSize: 19, fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { minHeight: 136, padding: 16, borderRadius: 24, gap: 3 },
  cardTitle: { fontSize: 17, fontWeight: '700' },
  cardEdit: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    width: 44,
    height: 44,
    marginBottom: 8,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingTop: 10,
    borderRadius: 20,
  },
  fileName: { flex: 1, fontSize: 16, fontWeight: '600', marginBottom: 8 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { width: 48, height: 48, borderRadius: 24, borderWidth: 3 },
  iconChoice: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
