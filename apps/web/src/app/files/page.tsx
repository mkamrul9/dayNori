'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FileItem, Folder } from '@daynori/contracts';
import { toneOf, tones, TONE_NAMES, type ToneName } from '@daynori/design-tokens';
import {
  ACCEPTED_FILES,
  fileLook,
  FOLDER_ICON_CHOICES,
  FOLDER_TEMPLATES,
  folderTrail,
  MAX_FOLDER_DEPTH,
  uniqueFolderName,
  uploadProblem,
  type FolderTemplate,
} from '@daynori/domain';
import { Dialog, FilePreviewDialog, Icon, type FileItemRecord } from '@daynori/ui-web';
import { LoadingRows } from '../../components/AccountGate';
import { useCreateRequest } from '../../navigation/createRequest';
import { useAuth } from '../../components/AuthContext';
import { toast } from '../../feedback/toast';
import { useShell } from '../../components/ShellContext';
import { useServiceCapabilities } from '../../config/capabilities';
import { uploadFile } from '../../data/uploadFile';
import { createWebApiClient } from '../../data/webApiClient';
import './files.css';

interface FileRow {
  id: string;
  name: string;
  folderId: string | null;
  createdAt: string;
}

interface Upload {
  key: string;
  name: string;
  percent: number;
  error?: string;
}

interface FolderDraft {
  folder: Folder | null;
  name: string;
  color: ToneName;
  icon: string;
}

/** Every outcome here is one short sentence; the failures all say what "could not" happen. */
const say = (message: string) =>
  toast(message, { tone: message.includes('could not') ? 'error' : 'success' });

export default function FilesPage() {
  const { themeMode } = useShell();
  const { workspaceId, isAuthenticated, openAuthModal, csrfToken } = useAuth();
  const capabilities = useServiceCapabilities();
  const client = useMemo(() => createWebApiClient({ csrfToken }), [csrfToken]);

  const [folders, setFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<FileRow[]>([]);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [draft, setDraft] = useState<FolderDraft | null>(null);
  const [removing, setRemoving] = useState<Folder | null>(null);
  const [preview, setPreview] = useState<FileItemRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const folderList = await client.listFolders(workspaceId);
      const rows: FileRow[] = [];
      let cursor: string | undefined;
      do {
        const page = await client.listItems(workspaceId, { kind: 'file', limit: 100, cursor });
        for (const item of page.data)
          rows.push({
            id: item.id,
            name: item.name ?? 'File',
            folderId: item.folderId,
            createdAt: item.createdAt,
          });
        cursor = page.meta.cursor || undefined;
      } while (cursor);
      setFolders(folderList.data.filter((folder) => !folder.deletedAt && !folder.isArchived));
      setFiles(rows);
      setState('ready');
    } catch {
      setState('failed');
    }
  }, [client, workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  // The address holds the open folder, so Back steps out of it and links keep working.
  useEffect(() => {
    const read = () => setFolderId(new URLSearchParams(window.location.search).get('folder'));
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);
  const openFolder = (id: string | null) => {
    window.history.pushState(null, '', id ? `/files?folder=${id}` : '/files');
    setFolderId(id);
    setQuery('');
  };

  const trail = folderTrail(folders, folderId);
  const current = trail.at(-1) ?? null;
  const search = query.trim().toLowerCase();
  const shownFolders = folders.filter((folder) =>
    search ? folder.name.toLowerCase().includes(search) : folder.parentId === (current?.id ?? null)
  );
  const shownFiles = files.filter((file) =>
    search ? file.name.toLowerCase().includes(search) : file.folderId === (current?.id ?? null)
  );
  const countIn = (id: string) =>
    files.filter((file) => file.folderId === id).length +
    folders.filter((folder) => folder.parentId === id).length;
  const siblingNames = (except?: string) =>
    folders
      .filter((folder) => folder.parentId === (current?.id ?? null) && folder.id !== except)
      .map((folder) => folder.name);
  const isFirstVisit = state === 'ready' && folders.length === 0 && files.length === 0;

  async function sendFiles(chosen: FileList | File[]) {
    if (!workspaceId) return;
    const target = current?.id ?? null;
    let added = 0;
    // One at a time: phones and the free server both cope better than with a burst.
    for (const file of [...chosen]) {
      const key = crypto.randomUUID();
      const problem = uploadProblem(file);
      setUploads((list) => [
        ...list,
        { key, name: file.name, percent: 0, error: problem ?? undefined },
      ]);
      if (problem) continue;
      const update = (change: Partial<Upload>) =>
        setUploads((list) => list.map((row) => (row.key === key ? { ...row, ...change } : row)));
      try {
        const saved = await uploadFile(client, workspaceId, file, target, (percent) =>
          update({ percent })
        );
        added += 1;
        setFiles((list) => [
          { id: saved.id, name: saved.name, folderId: target, createdAt: new Date().toISOString() },
          ...list,
        ]);
        setUploads((list) => list.filter((row) => row.key !== key));
      } catch (error) {
        update({ error: error instanceof Error ? error.message : 'The upload did not finish.' });
      }
    }
    if (added) say(added === 1 ? 'File added.' : `${added} files added.`);
  }

  async function addTemplate(template: FolderTemplate) {
    if (!workspaceId || busy) return;
    setBusy(true);
    try {
      const parent = await client.createFolder(workspaceId, {
        name: uniqueFolderName(template.name, siblingNames()),
        color: template.color,
        icon: template.icon,
        securityScope: 'standard',
      });
      for (const name of template.children)
        await client.createFolder(workspaceId, {
          name,
          parentId: parent.data.id,
          color: template.color,
          icon: 'folder',
          securityScope: 'standard',
        });
      say(`${parent.data.name} is ready. Rename anything you like.`);
    } catch {
      say('The folder could not be created. Check your connection and try again.');
    } finally {
      await load();
      setBusy(false);
    }
  }

  async function saveFolder(event: React.FormEvent) {
    event.preventDefault();
    if (!draft || !workspaceId || !draft.name.trim() || busy) return;
    setBusy(true);
    const name = uniqueFolderName(draft.name, siblingNames(draft.folder?.id));
    try {
      if (draft.folder)
        await client.updateFolder(workspaceId, draft.folder.id, {
          name,
          color: draft.color,
          icon: draft.icon,
          baseRevision: draft.folder.revision,
        });
      else
        await client.createFolder(workspaceId, {
          name,
          parentId: current?.id ?? null,
          color: draft.color,
          icon: draft.icon,
          securityScope: 'standard',
        });
      setDraft(null);
      say(draft.folder ? 'Folder updated.' : `${name} created.`);
    } catch {
      say('The folder could not be saved. It may have changed on another device.');
    } finally {
      await load();
      setBusy(false);
    }
  }

  async function removeFolder() {
    if (!removing || !workspaceId || busy) return;
    setBusy(true);
    try {
      await client.trashFolder(workspaceId, removing.id, {
        policy: 'preserve_to_parent',
        baseRevision: removing.revision,
      });
      if (removing.id === folderId) openFolder(removing.parentId);
      say(`${removing.name} removed. Its files were kept.`);
      setRemoving(null);
    } catch {
      say('The folder could not be removed. Try again.');
    } finally {
      await load();
      setBusy(false);
    }
  }

  async function openFile(id: string) {
    if (!workspaceId) return;
    try {
      const { data } = await client.getFileMetadata(workspaceId, id);
      setPreview(toPreview(data, folders));
    } catch {
      say('This file could not be opened. Check your connection.');
    }
  }

  const newFolder = () => setDraft({ folder: null, name: '', color: 'blue', icon: 'folder' });
  useCreateRequest('folder', newFolder, state === 'ready');
  // Browsers may refuse to open the picker after a page change, so the button is ready to press.
  useCreateRequest(
    'file',
    () => {
      picker.current?.click();
      addButton.current?.focus();
    },
    state === 'ready' && capabilities.files
  );
  const editFolder = (folder: Folder) =>
    setDraft({
      folder,
      name: folder.name,
      color: toneOf(folder.color),
      icon: folder.icon ?? 'folder',
    });

  if (!isAuthenticated)
    return (
      <div className="dn-page">
        <header className="dn-page-head">
          <h1>Files</h1>
        </header>
        <div className="files-start">
          <p>Sign in to keep your documents in private folders.</p>
          <button type="button" className="dn-primary-button" onClick={() => openAuthModal()}>
            Sign in
          </button>
        </div>
      </div>
    );

  return (
    <div
      className="dn-page files-page"
      data-dragging={dragging || undefined}
      onDragOver={(event) => {
        if (!capabilities.files || !event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        if (!capabilities.files) return;
        event.preventDefault();
        setDragging(false);
        void sendFiles(event.dataTransfer.files);
      }}
    >
      {trail.length > 0 && (
        <nav className="files-trail" aria-label="Folder path">
          <button type="button" onClick={() => openFolder(null)}>
            Files
          </button>
          {trail.slice(0, -1).map((folder) => (
            <React.Fragment key={folder.id}>
              <Icon name="chevron-right" size={14} />
              <button type="button" onClick={() => openFolder(folder.id)}>
                {folder.name}
              </button>
            </React.Fragment>
          ))}
        </nav>
      )}
      <header className="dn-page-head">
        <h1>{current?.name ?? 'Files'}</h1>
        {current && (
          <div className="dn-page-actions">
            <button
              type="button"
              className="dn-icon-button"
              aria-label={`Customise ${current.name}`}
              onClick={() => editFolder(current)}
            >
              <Icon name="edit" size={20} />
            </button>
          </div>
        )}
      </header>

      <div className="files-actions">
        <button
          ref={addButton}
          type="button"
          className="dn-primary-button"
          disabled={!capabilities.files}
          onClick={() => picker.current?.click()}
        >
          <Icon name="upload" size={18} /> Add files
        </button>
        <button
          type="button"
          className="dn-soft-button"
          disabled={trail.length >= MAX_FOLDER_DEPTH}
          onClick={newFolder}
        >
          <Icon name="folder" size={18} /> New folder
        </button>
        <input
          ref={picker}
          type="file"
          multiple
          hidden
          accept={ACCEPTED_FILES}
          aria-label="Choose files"
          onChange={(event) => {
            if (event.target.files) void sendFiles(event.target.files);
            event.target.value = '';
          }}
        />
      </div>
      {!capabilities.files && (
        <p className="files-note">
          File storage isn’t connected on this server yet. You can set up your folders now.
        </p>
      )}

      {uploads.length > 0 && (
        <ul className="files-uploads" aria-label="Uploads">
          {uploads.map((row) => (
            <li key={row.key} data-failed={Boolean(row.error) || undefined}>
              <span className="files-name">{row.name}</span>
              <span>{row.error ?? (row.percent < 100 ? `${row.percent}%` : 'Checking…')}</span>
              {row.error ? (
                <button
                  type="button"
                  className="dn-icon-button"
                  aria-label={`Dismiss ${row.name}`}
                  onClick={() => setUploads((list) => list.filter((r) => r.key !== row.key))}
                >
                  <Icon name="x" size={18} />
                </button>
              ) : (
                <progress max={100} value={row.percent} aria-label={`Uploading ${row.name}`} />
              )}
            </li>
          ))}
        </ul>
      )}

      {(folders.length > 0 || files.length > 0) && (
        <input
          type="search"
          className="dn-input files-search"
          aria-label="Search files and folders"
          placeholder="Search files and folders"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      )}

      {state === 'loading' && <LoadingRows label="Opening your files" />}
      {state === 'failed' && (
        <div className="files-start" role="alert">
          <p>Your files couldn’t be loaded. The server may still be waking up.</p>
          <button type="button" className="dn-soft-button" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      {isFirstVisit && (
        <section aria-labelledby="files-starters">
          <h2 id="files-starters" className="files-heading">
            Pick what you need to keep
          </h2>
          <ul className="files-grid">
            {FOLDER_TEMPLATES.map((template) => (
              <li key={template.id}>
                <button
                  type="button"
                  className="files-folder"
                  style={toneStyle(toneOf(template.color), themeMode)}
                  disabled={busy}
                  onClick={() => void addTemplate(template)}
                >
                  <span className="dn-tone-chip">
                    <Icon name={template.icon} size={22} />
                  </span>
                  <span className="files-folder-name">{template.name}</span>
                  <span className="files-folder-meta">{template.description}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {shownFolders.length > 0 && (
        <ul className="files-grid" aria-label="Folders">
          {shownFolders.map((folder) => (
            <li key={folder.id}>
              <button
                type="button"
                className="files-folder"
                style={toneStyle(toneOf(folder.color), themeMode)}
                onClick={() => openFolder(folder.id)}
              >
                <span className="dn-tone-chip">
                  <Icon name={folder.icon ?? 'folder'} size={22} />
                </span>
                <span className="files-folder-name">{folder.name}</span>
                <span className="files-folder-meta">
                  {countIn(folder.id) === 1 ? '1 item' : `${countIn(folder.id)} items`}
                </span>
              </button>
              <button
                type="button"
                className="files-folder-edit"
                aria-label={`Customise ${folder.name}`}
                onClick={() => editFolder(folder)}
              >
                <Icon name="edit" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {shownFiles.length > 0 && (
        <ul className="dn-surface dn-list files-list" aria-label="Files">
          {shownFiles.map((file) => {
            const look = fileLook(file.name);
            return (
              <li key={file.id}>
                <button
                  type="button"
                  className="dn-row files-row"
                  onClick={() => void openFile(file.id)}
                >
                  <span className="dn-tone-chip" style={toneStyle(toneOf(look.tone), themeMode)}>
                    <Icon name={look.icon} size={20} />
                  </span>
                  <span className="dn-row-title">{file.name}</span>
                  <span className="dn-row-meta">
                    {new Date(file.createdAt).toLocaleDateString(undefined, {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {state === 'ready' && !isFirstVisit && !shownFiles.length && !shownFolders.length && (
        <p className="dn-empty">
          {search
            ? `Nothing matches “${query.trim()}”.`
            : 'Nothing here yet. Add files or a folder.'}
        </p>
      )}

      <Dialog
        isOpen={draft !== null}
        onClose={() => setDraft(null)}
        title={draft?.folder ? 'Customise folder' : 'New folder'}
        themeMode={themeMode}
      >
        {draft && (
          <form className="files-form" onSubmit={(event) => void saveFolder(event)}>
            <div className="files-form-preview" style={toneStyle(draft.color, themeMode)}>
              <span className="dn-tone-chip">
                <Icon name={draft.icon} size={26} />
              </span>
              <strong>{draft.name.trim() || 'Folder name'}</strong>
            </div>
            <label>
              Name
              <input
                className="dn-input"
                value={draft.name}
                maxLength={120}
                autoFocus
                required
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              />
            </label>
            <fieldset>
              <legend>Colour</legend>
              <div className="files-choices">
                {TONE_NAMES.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className="files-swatch"
                    aria-label={name}
                    aria-pressed={draft.color === name}
                    style={{ background: tones[name][themeMode].solid }}
                    onClick={() => setDraft({ ...draft, color: name })}
                  />
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Icon</legend>
              <div className="files-choices">
                {FOLDER_ICON_CHOICES.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className="files-icon-choice"
                    aria-label={name.replace('-', ' ')}
                    aria-pressed={draft.icon === name}
                    style={toneStyle(draft.color, themeMode)}
                    onClick={() => setDraft({ ...draft, icon: name })}
                  >
                    <Icon name={name} size={20} />
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="files-form-actions">
              {draft.folder && (
                <button
                  type="button"
                  className="dn-text-button files-remove"
                  onClick={() => {
                    setRemoving(draft.folder);
                    setDraft(null);
                  }}
                >
                  Remove folder
                </button>
              )}
              <button
                type="submit"
                className="dn-primary-button"
                disabled={busy || !draft.name.trim()}
              >
                {draft.folder ? 'Save' : 'Create folder'}
              </button>
            </div>
          </form>
        )}
      </Dialog>

      <Dialog
        isOpen={removing !== null}
        onClose={() => setRemoving(null)}
        title={`Remove ${removing?.name ?? 'folder'}?`}
        description="Everything inside moves up one level. No files are deleted."
        themeMode={themeMode}
      >
        <div className="files-form-actions">
          <button type="button" className="dn-text-button" onClick={() => setRemoving(null)}>
            Keep folder
          </button>
          <button
            type="button"
            className="dn-primary-button"
            disabled={busy}
            onClick={() => void removeFolder()}
          >
            Remove folder
          </button>
        </div>
      </Dialog>

      {workspaceId && (
        <FilePreviewDialog
          isOpen={preview !== null}
          onClose={() => setPreview(null)}
          themeMode={themeMode}
          file={preview}
          workspaceId={workspaceId}
          onRequestDownloadUrl={async (file) =>
            (await client.getFileDownloadCapability(workspaceId, file.id)).data.downloadUrl
          }
          onDelete={async (file) => {
            await client.deleteFile(workspaceId, file.id);
            setFiles((list) => list.filter((row) => row.id !== file.id));
            setPreview(null);
            say(`${file.fileName} deleted.`);
          }}
        />
      )}
    </div>
  );
}

function toneStyle(name: ToneName, mode: 'light' | 'dark'): React.CSSProperties {
  const tone = tones[name][mode];
  return {
    '--tone-soft': tone.soft,
    '--tone-ink': tone.ink,
    '--tone-solid': tone.solid,
    // White is too faint on yellow.
    '--tone-on-solid': name === 'sun' ? '#3D2A00' : '#ffffff',
  } as React.CSSProperties;
}

function toPreview(file: FileItem, folders: Folder[]): FileItemRecord {
  return {
    id: file.id,
    fileName: file.fileName,
    detectedMimeType: file.detectedMimeType,
    byteSize: file.byteSize,
    version: Number(file.version) || 1,
    quarantineStatus: file.quarantineStatus,
    sha256Checksum: file.sha256Checksum,
    folderName: folders.find((folder) => folder.id === file.folderId)?.name ?? null,
    verifiedAt: file.verifiedAt,
    createdAt: file.createdAt,
    rejectionReason: file.rejectionReason,
  };
}
