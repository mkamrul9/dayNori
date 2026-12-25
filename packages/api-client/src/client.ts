import {
  HealthResponseSchema,
  SmokeResponseSchema,
  HealthCheckResponseSchema,
  ServiceCapabilitiesResponseSchema,
  type ServiceCapabilitiesResponse,
  ReadinessCheckResponseSchema,
  WorkspaceListResponseSchema,
  WorkspaceResponseSchema,
  MemberListResponseSchema,
  MemberResponseSchema,
  ItemListResponseSchema,
  ItemResponseSchema,
  ProvisionWorkspaceResponseSchema,
  ProfileResponseSchema,
  type HealthResponse,
  type SmokeResponse,
  type HealthCheckResponse,
  type ReadinessCheckResponse,
  type WorkspaceListResponse,
  type WorkspaceResponse,
  type CreateWorkspaceRequestInput,
  type MemberListResponse,
  type MemberResponse,
  type AddMemberRequest,
  type ItemListResponse,
  type ItemResponse,
  type CreateItemRequestInput,
  type ItemListQueryInput,
  type Item,
  type ProvisionWorkspaceRequest,
  type ProvisionWorkspaceResponse,
  type ProfileResponse,
  type UpdatePreferencesRequest,
  SyncPushResponseSchema,
  SyncPullResponseSchema,
  SyncBootstrapResponseSchema,
  type SyncPushRequest,
  type SyncPushResponse,
  type SyncPullQuery,
  type SyncPullResponse,
  type SyncBootstrapQuery,
  type SyncBootstrapResponse,
  FolderResponseSchema,
  FolderListResponseSchema,
  FolderDeleteResultSchema,
  TagResponseSchema,
  TagListResponseSchema,
  ItemTagListResponseSchema,
  ItemLinkResponseSchema,
  ItemLinkListResponseSchema,
  NoteResponseSchema,
  NoteListResponseSchema,
  type CreateFolderRequest,
  type UpdateFolderRequest,
  type MoveFolderRequest,
  type ReorderFolderRequest,
  type ArchiveFolderRequest,
  type PinFolderRequest,
  type DeleteFolderRequest,
  type RestoreFolderRequest,
  type RebalanceSiblingsRequest,
  type CreateTagRequest,
  type UpdateTagRequest,
  type AddItemTagRequest,
  type CreateItemLinkRequest,
  type FolderResponse,
  type FolderListResponse,
  type FolderDeleteResult,
  type TagResponse,
  type TagListResponse,
  type ItemTagListResponse,
  type ItemLinkResponse,
  type ItemLinkListResponse,
  type CreateNoteRequest,
  type UpdateNoteRequest,
  type NoteListQuery,
  type NoteResponse,
  type NoteListResponse,
  TaskResponseSchema,
  TaskListResponseSchema,
  type CreateTaskRequest,
  type UpdateTaskRequest,
  type CompleteTaskRequest,
  type ReopenTaskRequest,
  type TaskListQuery,
  type TaskResponse,
  type TaskListResponse,
  RoutineResponseSchema,
  RoutineListResponseSchema,
  RoutineOccurrenceResponseSchema,
  RoutineOccurrenceListResponseSchema,
  type CreateRoutineRequest,
  type UpdateRoutineRequest,
  type CompleteOccurrenceRequest,
  type SkipOccurrenceRequest,
  type ReopenOccurrenceRequest,
  type RoutineListQuery,
  type GenerateOccurrencesQuery,
  type RoutineResponse,
  type RoutineListResponse,
  type RoutineOccurrenceResponse,
  type RoutineOccurrenceListResponse,
  JournalEntryResponseSchema,
  JournalEntryListResponseSchema,
  type CreateJournalEntryRequest,
  type UpdateJournalEntryRequest,
  type JournalEntryListQuery,
  type JournalEntryResponse,
  type JournalEntryListResponse,
  ReserveUploadResponseSchema,
  FinalizeUploadResponseSchema,
  UploadStatusResponseSchema,
  CancelReservationResponseSchema,
  DownloadCapabilityResponseSchema,
  FileItemResponseSchema,
  StorageQuotaResponseSchema,
  ItemAttachmentResponseSchema,
  ListItemAttachmentsResponseSchema,
  type ReserveUploadRequest,
  type ReserveUploadResponse,
  type FinalizeUploadRequest,
  type FinalizeUploadResponse,
  type UploadStatusResponse,
  type CancelReservationResponse,
  type DownloadCapabilityResponse,
  type FileItemResponse,
  type StorageQuotaResponse,
  type LinkItemAttachmentRequest,
  type ItemAttachmentResponse,
  type ListItemAttachmentsResponse,
  CalendarEventResponseSchema,
  CalendarReadModelResponseSchema,
  type CreateCalendarEventRequest,
  type UpdateCalendarEventRequest,
  type CalendarFeedQuery,
  type CalendarEventResponse,
  type CalendarReadModelResponse,
  ReminderRuleResponseSchema,
  ReminderRuleListResponseSchema,
  ReminderInstanceResponseSchema,
  ReminderInstanceListResponseSchema,
  ReminderDeliveryResponseSchema,
  DeviceResponseSchema,
  DeviceListResponseSchema,
  DeviceScheduleResponseSchema,
  DeviceScheduleListResponseSchema,
  WebPushSubscriptionResponseSchema,
  WebPushSubscriptionListResponseSchema,
  VapidPublicKeyResponseSchema,
  TestWebPushResponseSchema,
  type RegisterWebPushSubscriptionRequest,
  type WebPushSubscriptionResponse,
  type WebPushSubscriptionListResponse,
  type VapidPublicKeyResponse,
  type TestWebPushRequest,
  type TestWebPushResponse,
  type CreateReminderRuleRequest,
  type UpdateReminderRuleRequest,
  type SnoozeReminderRequest,
  type RecordDeliveryReceiptRequest,
  type RegisterDeviceRequest,
  type AcknowledgeDeviceScheduleRequest,
  type ReminderRuleResponse,
  type ReminderRuleListResponse,
  type ReminderInstanceResponse,
  type ReminderInstanceListResponse,
  type ReminderDeliveryResponse,
  type DeviceResponse,
  type DeviceListResponse,
  type DeviceScheduleResponse,
  type DeviceScheduleListResponse,
  SavedViewResponseSchema,
  SavedViewListResponseSchema,
  ResolvedItemLinkListResponseSchema,
  type CreateSavedViewRequest,
  type UpdateSavedViewRequest,
  type SavedViewResponse,
  type SavedViewListResponse,
  type ResolvedItemLinkListResponse,
  SearchResponseSchema,
  type SearchResponse,
  type SearchQueryInput,
  ReauthenticateResponseSchema,
  CreateExportResponseSchema,
  ImportPreviewResponseSchema,
  ExecuteImportResponseSchema,
  type ReauthenticateRequest,
  type ReauthenticateResponse,
  type CreateExportRequest,
  type CreateExportResponse,
  type ImportPreviewResponse,
  type ExecuteImportRequest,
  type ExecuteImportResponse,
  RequestAccountDeletionResponseSchema,
  ConfirmAccountDeletionResponseSchema,
  CancelAccountDeletionResponseSchema,
  AccountDeletionStatusResponseSchema,
  RequestWorkspaceDeletionResponseSchema,
  PublicDeletionRequestResponseSchema,
  VerifyPublicDeletionResponseSchema,
  type RequestAccountDeletionBody,
  type RequestAccountDeletionResponse,
  type ConfirmAccountDeletionBody,
  type ConfirmAccountDeletionResponse,
  type CancelAccountDeletionBody,
  type CancelAccountDeletionResponse,
  type AccountDeletionStatusResponse,
  type RequestWorkspaceDeletionBody,
  type RequestWorkspaceDeletionResponse,
  type PublicDeletionRequestSubmission,
  type PublicDeletionRequestResponse,
  type VerifyPublicDeletionRequestBody,
  type VerifyPublicDeletionResponse,
  ExpenseCategoryResponseSchema,
  ExpenseCategoryListResponseSchema,
  ExpenseResponseSchema,
  ExpenseListResponseSchema,
  ExpenseMonthlySummaryResponseSchema,
  ExpenseRecurringTemplateResponseSchema,
  ExpenseRecurringTemplateListResponseSchema,
  ExpenseBudgetResponseSchema,
  ExpenseBudgetListResponseSchema,
  type CreateExpenseCategoryBody,
  type UpdateExpenseCategoryBody,
  type ExpenseCategoryResponse,
  type ExpenseCategoryListResponse,
  type CreateExpenseBody,
  type UpdateExpenseBody,
  type ExpenseResponse,
  type ExpenseListResponse,
  type ExpenseListQuery,
  type ExpenseMonthlySummaryResponse,
  type CreateExpenseRecurringTemplateBody,
  type ExpenseRecurringTemplateResponse,
  type ExpenseRecurringTemplateListResponse,
  type CreateExpenseBudgetBody,
  type UpdateExpenseBudgetBody,
  type ExpenseBudgetResponse,
  type ExpenseBudgetListResponse,
  type ExpenseExportQuery,
  CustomSectionResponseSchema,
  ListCustomSectionsResponseSchema,
  CustomSectionSchemaResponseSchema,
  CustomSectionRecordResponseSchema,
  ListCustomSectionRecordsResponseSchema,
  QueryExistingRecordViewResponseSchema,
  CustomSectionTemplateResponseSchema,
  ListCustomSectionTemplatesResponseSchema,
  SchemaMigrationPreviewResponseSchema,
  type CreateCustomSectionRequest,
  type UpdateCustomSectionRequest,
  type CreateCustomSectionSchemaRequest,
  type CreateCustomSectionRecordRequest,
  type UpdateCustomSectionRecordRequest,
  type QueryExistingRecordViewRequest,
  type QueryExistingRecordViewResponse,
  type CustomSectionResponse,
  type ListCustomSectionsResponse,
  type CustomSectionSchemaResponse,
  type CustomSectionRecordResponse,
  type ListCustomSectionRecordsResponse,
  type CreateCustomSectionTemplateRequest,
  type CustomSectionTemplateResponse,
  type ListCustomSectionTemplatesResponse,
  DriveConnectionStatusResponseSchema,
  StartDriveConnectResponseSchema,
  CompleteDriveConnectResponseSchema,
  DisconnectDriveResponseSchema,
  ListDriveLinkedFilesResponseSchema,
  DriveSelectFileResponseSchema,
  DrivePickerTokenResponseSchema,
  AcknowledgeDriveOfflineResponseSchema,
  RoomListResponseSchema,
  RoomResponseSchema,
  RoomInvitationResponseSchema,
  RoomInvitationListResponseSchema,
  RoomInvitationPreviewResponseSchema,
  AcceptRoomInvitationResponseSchema,
  CopyPersonalItemToRoomPreviewResponseSchema,
  CopyPersonalItemToRoomResponseSchema,
  RoomContentResponseSchema,
  RoomChatMessageResponseSchema,
  RoomChatMessageListResponseSchema,
  RoomChatReadStateResponseSchema,
  RoomChatEventsResponseSchema,
  UgcReportResponseSchema,
  UgcTermsStatusResponseSchema,
  UserBlockResponseSchema,
  UserBlockListResponseSchema,
  ModerationReportListResponseSchema,
  AiConsentStatusResponseSchema,
  AiIndexResultResponseSchema,
  AiRetrieveResponseSchema,
  AiPurgeResponseSchema,
  AiAskResponseSchema,
  AiProposalResponseSchema,
  BatchConfirmAiProposalsResponseSchema,
  AiAssistantHistoryResponseSchema,
  AiAssistantDraftResponseSchema,
  AiSourceAccessResponseSchema,
  DeleteAiHistoryResponseSchema,
  TranscribeAudioResponseSchema,
  AiStreamEventSchema,
  BillingCatalogResponseSchema,
  BillingEntitlementResponseSchema,
  BillingUsageResponseSchema,
  VerifyPurchaseResponseSchema,
  RestorePurchasesResponseSchema,
  BillingEventIngestResponseSchema,
  CreateFeedbackReportRequestSchema,
  FeedbackReportResponseSchema,
  FeedbackReportListResponseSchema,
  FeedbackTriageListResponseSchema,
  FeedbackTriageResponseSchema,
  FeedbackReportUpdateSchema,
  FeedbackInternalNoteCreateSchema,
  FeedbackInternalNoteListResponseSchema,
  FeedbackTriageAuditListResponseSchema,
  FeedbackRetentionPurgeRequestSchema,
  FeedbackRetentionPurgeResponseSchema,
  type StartDriveConnectRequest,
  type CompleteDriveConnectRequest,
  type DriveSelectFileRequest,
  type DriveConnectionStatusResponse,
  type StartDriveConnectResponse,
  type CompleteDriveConnectResponse,
  type DisconnectDriveResponse,
  type ListDriveLinkedFilesResponse,
  type DriveSelectFileResponse,
  type DrivePickerTokenResponse,
  type AcknowledgeDriveOfflineResponse,
  type CreateRoomRequest,
  type CreateRoomInvitationRequest,
  type AcceptRoomInvitationRequest,
  type UpdateRoomMemberRoleRequest,
  type TransferRoomOwnershipRequest,
  type CopyPersonalItemToRoomRequest,
  type RoomListResponse,
  type RoomResponse,
  type RoomContentResponse,
  type SendRoomChatMessageRequest,
  type EditRoomChatMessageRequest,
  type UpdateRoomChatReadStateRequest,
  type UpdateRoomChatMuteRequest,
  type RoomChatMessageResponse,
  type RoomChatMessageListResponse,
  type RoomChatReadStateResponse,
  type RoomChatEventsResponse,
  type CreateUgcReportRequest,
  type AcceptUgcTermsRequest,
  type BlockUserRequest,
  type UpdateModerationReportRequest,
  type UgcReportResponse,
  type UgcTermsStatusResponse,
  type UserBlockResponse,
  type UserBlockListResponse,
  type ModerationReportListResponse,
  type AcceptAiConsentRequest,
  type DisableAiRequest,
  type AiIndexSourceRequest,
  type AiRetrieveRequest,
  type AiConsentStatusResponse,
  type AiIndexResultResponse,
  type AiRetrieveResponse,
  type AiPurgeResponse,
  type AiAskRequest,
  type AiAskResponse,
  type CreateAiProposalRequest,
  type ConfirmAiProposalRequest,
  type UpdateAiProposalRequest,
  type BatchConfirmAiProposalsRequest,
  type BatchConfirmAiProposalsResponse,
  type AiProposalResponse,
  type AiAssistantHistoryResponse,
  type AiAssistantDraftResponse,
  type AiSourceAccessResponse,
  type SaveAiDraftRequest,
  type ClearAiDraftRequest,
  type AiSourceAccessRequest,
  type DeleteAiHistoryRequest,
  type DeleteAiHistoryResponse,
  type TranscribeAudioRequest,
  type TranscribeAudioResponse,
  type AiAskStreamRequest,
  type AiStreamEvent,
  type BillingCatalogResponse,
  type BillingEntitlementResponse,
  type BillingUsageResponse,
  type VerifyPurchaseRequest,
  type VerifyPurchaseResponse,
  type RestorePurchasesRequest,
  type RestorePurchasesResponse,
  type BillingEventIngestRequest,
  type BillingEventIngestResponse,
  type CreateFeedbackReportRequest,
  type FeedbackReportResponse,
  type FeedbackReportListResponse,
  type FeedbackTriageQuery,
  type FeedbackTriageListResponse,
  type FeedbackTriageResponse,
  type FeedbackReportUpdate,
  type FeedbackInternalNoteCreate,
  type FeedbackInternalNoteListResponse,
  type FeedbackInternalNote,
  type FeedbackTriageAuditListResponse,
  type FeedbackRetentionPurgeRequest,
  type FeedbackRetentionPurgeResponse,
  type RoomInvitationResponse,
  type RoomInvitationListResponse,
  type RoomInvitationPreviewResponse,
  type AcceptRoomInvitationResponse,
  type CopyPersonalItemToRoomPreviewResponse,
  type CopyPersonalItemToRoomResponse,
  type PreviewSchemaMigrationRequest,
  type SchemaMigrationPreviewResponse,
} from '@daynori/contracts';
import {
  ApiClientError,
  ApiAuthError,
  ApiNotFoundError,
  ApiValidationError,
  ApiConflictError,
  ApiRateLimitError,
  ApiPayloadTooLargeError,
} from './errors.js';

export interface ApiClientOptions {
  baseUrl: string;
  token?: string | (() => Promise<string | null> | string | null);
  csrfToken?: string | (() => Promise<string | null> | string | null);
  headers?:
    Record<string, string> | (() => Promise<Record<string, string>> | Record<string, string>);
  fetchFn?: typeof fetch;
  defaultTimeoutMs?: number;
}

export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

export class DaynoriApiClient {
  private readonly baseUrl: string;
  private readonly tokenResolver?: string | (() => Promise<string | null> | string | null);
  private readonly csrfTokenResolver?: string | (() => Promise<string | null> | string | null);
  private readonly headersResolver?:
    Record<string, string> | (() => Promise<Record<string, string>> | Record<string, string>);
  private readonly fetch: typeof fetch;
  private readonly defaultTimeoutMs: number;

  constructor(options: ApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.tokenResolver = options.token;
    this.csrfTokenResolver = options.csrfToken;
    this.headersResolver = options.headers;
    this.fetch = options.fetchFn ?? globalThis.fetch.bind(globalThis);
    this.defaultTimeoutMs = options.defaultTimeoutMs ?? 10_000;
  }

  private async resolveToken(): Promise<string | null> {
    if (!this.tokenResolver) {
      return null;
    }
    if (typeof this.tokenResolver === 'function') {
      return this.tokenResolver();
    }
    return this.tokenResolver;
  }

  private async resolveCsrfToken(): Promise<string | null> {
    if (this.csrfTokenResolver) {
      if (typeof this.csrfTokenResolver === 'function') {
        return this.csrfTokenResolver();
      }
      return this.csrfTokenResolver;
    }
    const globalDoc = (globalThis as unknown as { document?: { cookie?: string } }).document;
    if (globalDoc && globalDoc.cookie) {
      const match = globalDoc.cookie.match(/(?:^|;\s*)daynori_csrf_token=([^;]+)/);
      if (match) {
        return decodeURIComponent(match[1]!);
      }
    }
    return null;
  }

  private async request<T>(
    endpoint: string,
    init: RequestInit,
    options?: RequestOptions
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const token = await this.resolveToken();

    const resolvedDefaultHeaders = this.headersResolver
      ? typeof this.headersResolver === 'function'
        ? await this.headersResolver()
        : this.headersResolver
      : {};

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...resolvedDefaultHeaders,
      ...((options?.headers as Record<string, string>) || {}),
    };

    if (init.body && typeof init.body === 'string') {
      headers['Content-Type'] = 'application/json';
    }

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const method = (init.method || 'GET').toUpperCase();
    const isMutating = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method);

    if (isMutating && !headers['x-csrf-token'] && !headers['X-CSRF-Token']) {
      const csrf = await this.resolveCsrfToken();
      if (csrf) {
        headers['x-csrf-token'] = csrf;
      }
    }

    // Set up timeout and cancellation signal handling
    const timeoutMs = options?.timeoutMs ?? this.defaultTimeoutMs;
    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), timeoutMs);

    const effectiveSignal = options?.signal;
    if (effectiveSignal) {
      // If client provided a signal, link it to timeout
      if (effectiveSignal.aborted) {
        clearTimeout(timeoutId);
        throw effectiveSignal.reason ?? new Error('Request aborted');
      }
      effectiveSignal.addEventListener('abort', () => timeoutController.abort());
    }

    try {
      const response = await this.fetch(url, {
        ...init,
        headers: {
          ...headers,
          ...(init.headers as Record<string, string>),
        },
        signal: timeoutController.signal,
      });

      if (!response.ok) {
        await this.handleErrorResponse(response);
      }

      // 204 No Content
      if (response.status === 204) {
        return undefined as T;
      }

      const json = await response.json();
      return json as T;
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        throw err;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw err;
      }
      throw new ApiClientError(err instanceof Error ? err.message : 'Network error', {
        code: 'NETWORK_ERROR',
        statusCode: 0,
      });
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private async handleErrorResponse(response: Response): Promise<never> {
    let payload: Record<string, unknown> | null = null;
    try {
      payload = (await response.json()) as Record<string, unknown>;
    } catch {
      // Response body was not JSON
    }

    const errObj = payload && typeof payload['error'] === 'object' ? payload['error'] : null;
    const message =
      errObj && typeof (errObj as Record<string, unknown>)['message'] === 'string'
        ? ((errObj as Record<string, unknown>)['message'] as string)
        : `HTTP request failed with status ${response.status}`;
    const code =
      errObj && typeof (errObj as Record<string, unknown>)['code'] === 'string'
        ? ((errObj as Record<string, unknown>)['code'] as string)
        : 'HTTP_ERROR';
    const requestId =
      (errObj && typeof (errObj as Record<string, unknown>)['requestId'] === 'string'
        ? ((errObj as Record<string, unknown>)['requestId'] as string)
        : undefined) ??
      response.headers.get('x-request-id') ??
      undefined;
    const retryAfter =
      errObj && typeof (errObj as Record<string, unknown>)['retryAfter'] === 'number'
        ? ((errObj as Record<string, unknown>)['retryAfter'] as number)
        : response.headers.get('retry-after')
          ? parseInt(response.headers.get('retry-after')!, 10)
          : undefined;

    switch (response.status) {
      case 400:
        throw new ApiValidationError(message, { requestId });
      case 401:
        throw new ApiAuthError(message, { requestId });
      case 404:
        throw new ApiNotFoundError(message, { requestId });
      case 409:
        throw new ApiConflictError(message, { requestId });
      case 413:
        throw new ApiPayloadTooLargeError(message, { requestId });
      case 429:
        throw new ApiRateLimitError(message, { requestId, retryAfter });
      default:
        throw new ApiClientError(message, {
          code,
          statusCode: response.status,
          requestId,
        });
    }
  }

  // --- Foundation & Health ---

  async getServiceCapabilities(options?: RequestOptions): Promise<ServiceCapabilitiesResponse> {
    const raw = await this.request<unknown>('/v1/public/capabilities', { method: 'GET' }, options);
    return ServiceCapabilitiesResponseSchema.parse(raw);
  }

  async getHealth(options?: RequestOptions): Promise<HealthCheckResponse> {
    const raw = await this.request<unknown>('/v1/health', { method: 'GET' }, options);
    return HealthCheckResponseSchema.parse(raw);
  }

  async getReady(options?: RequestOptions): Promise<ReadinessCheckResponse> {
    const raw = await this.request<unknown>('/v1/ready', { method: 'GET' }, options);
    return ReadinessCheckResponseSchema.parse(raw);
  }

  async getOpenApiSpec(options?: RequestOptions): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>('/v1/openapi.json', { method: 'GET' }, options);
  }

  // --- Workspaces ---

  async listWorkspaces(options?: RequestOptions): Promise<WorkspaceListResponse> {
    const raw = await this.request<unknown>('/v1/workspaces', { method: 'GET' }, options);
    return WorkspaceListResponseSchema.parse(raw);
  }

  async createWorkspace(
    data: CreateWorkspaceRequestInput,
    options?: RequestOptions
  ): Promise<WorkspaceResponse> {
    const raw = await this.request<unknown>(
      '/v1/workspaces',
      { method: 'POST', body: JSON.stringify(data) },
      options
    );
    return WorkspaceResponseSchema.parse(raw);
  }

  async getWorkspace(workspaceId: string, options?: RequestOptions): Promise<WorkspaceResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}`,
      { method: 'GET' },
      options
    );
    return WorkspaceResponseSchema.parse(raw);
  }

  async provisionPersonalWorkspace(
    data?: ProvisionWorkspaceRequest,
    options?: RequestOptions
  ): Promise<ProvisionWorkspaceResponse> {
    const raw = await this.request<unknown>(
      '/v1/workspaces/provision',
      { method: 'POST', body: data ? JSON.stringify(data) : undefined },
      options
    );
    return ProvisionWorkspaceResponseSchema.parse(raw);
  }

  async getPersonalWorkspace(options?: RequestOptions): Promise<WorkspaceResponse> {
    const raw = await this.request<unknown>('/v1/workspaces/personal', { method: 'GET' }, options);
    return WorkspaceResponseSchema.parse(raw);
  }

  // --- Users & Preferences ---

  async getUserPreferences(options?: RequestOptions): Promise<ProfileResponse> {
    const raw = await this.request<unknown>('/v1/users/me/preferences', { method: 'GET' }, options);
    return ProfileResponseSchema.parse(raw);
  }

  async updateUserPreferences(
    data: UpdatePreferencesRequest,
    options?: RequestOptions
  ): Promise<ProfileResponse> {
    const raw = await this.request<unknown>(
      '/v1/users/me/preferences',
      { method: 'PATCH', body: JSON.stringify(data) },
      options
    );
    return ProfileResponseSchema.parse(raw);
  }

  // --- Memberships ---

  async listMembers(workspaceId: string, options?: RequestOptions): Promise<MemberListResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/members`,
      { method: 'GET' },
      options
    );
    return MemberListResponseSchema.parse(raw);
  }

  async addMember(
    workspaceId: string,
    data: AddMemberRequest,
    options?: RequestOptions
  ): Promise<MemberResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/members`,
      { method: 'POST', body: JSON.stringify(data) },
      options
    );
    return MemberResponseSchema.parse(raw);
  }

  async removeMember(workspaceId: string, userId: string, options?: RequestOptions): Promise<void> {
    await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
      options
    );
  }

  // --- Items & Keyset Pagination ---

  async listItems(
    workspaceId: string,
    query?: ItemListQueryInput,
    options?: RequestOptions
  ): Promise<ItemListResponse> {
    const searchParams = new URLSearchParams();
    if (query?.limit) searchParams.set('limit', String(query.limit));
    if (query?.cursor) searchParams.set('cursor', query.cursor);
    if (query?.folderId) searchParams.set('folderId', query.folderId);
    if (query?.kind) searchParams.set('kind', query.kind);

    const qs = searchParams.toString();
    const endpoint = `/v1/workspaces/${encodeURIComponent(workspaceId)}/items${qs ? `?${qs}` : ''}`;
    const raw = await this.request<unknown>(endpoint, { method: 'GET' }, options);
    return ItemListResponseSchema.parse(raw);
  }

  async createItem(
    workspaceId: string,
    data: CreateItemRequestInput,
    options?: RequestOptions
  ): Promise<ItemResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/items`,
      { method: 'POST', body: JSON.stringify(data) },
      options
    );
    return ItemResponseSchema.parse(raw);
  }

  async getItem(
    workspaceId: string,
    itemId: string,
    options?: RequestOptions
  ): Promise<ItemResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/items/${encodeURIComponent(itemId)}`,
      { method: 'GET' },
      options
    );
    return ItemResponseSchema.parse(raw);
  }

  async deleteItem(workspaceId: string, itemId: string, options?: RequestOptions): Promise<void> {
    await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/items/${encodeURIComponent(itemId)}`,
      { method: 'DELETE' },
      options
    );
  }

  /**
   * Keyset pagination async generator iterating over all items in a workspace
   */
  async *paginateItems(
    workspaceId: string,
    query?: Omit<ItemListQueryInput, 'cursor'>,
    options?: RequestOptions
  ): AsyncGenerator<Item, void, undefined> {
    let cursor: string | undefined = undefined;

    do {
      const page = await this.listItems(workspaceId, { ...query, cursor }, options);

      for (const item of page.data) {
        yield item;
      }

      cursor = page.meta.cursor;
    } while (cursor);
  }

  // --- Sync Module (Phase 12) ---

  async syncPush(request: SyncPushRequest, options?: RequestOptions): Promise<SyncPushResponse> {
    const raw = await this.request<unknown>(
      '/v1/sync/push',
      {
        method: 'POST',
        body: JSON.stringify(request),
      },
      options
    );
    return SyncPushResponseSchema.parse(raw);
  }

  async syncPull(query: SyncPullQuery, options?: RequestOptions): Promise<SyncPullResponse> {
    const params = new URLSearchParams();
    params.set('workspaceId', query.workspaceId);
    if (query.cursor) params.set('cursor', query.cursor);
    if (query.limit !== undefined) params.set('limit', String(query.limit));

    const raw = await this.request<unknown>(
      `/v1/sync/pull?${params.toString()}`,
      { method: 'GET' },
      options
    );
    return SyncPullResponseSchema.parse(raw);
  }

  async syncBootstrap(
    query: SyncBootstrapQuery,
    options?: RequestOptions
  ): Promise<SyncBootstrapResponse> {
    const params = new URLSearchParams();
    params.set('workspaceId', query.workspaceId);

    const raw = await this.request<unknown>(
      `/v1/sync/bootstrap?${params.toString()}`,
      { method: 'GET' },
      options
    );
    return SyncBootstrapResponseSchema.parse(raw);
  }

  // --- Phase 14: Organization (Folders, Tags, Links) ---

  async createFolder(
    workspaceId: string,
    request: CreateFolderRequest,
    options?: RequestOptions
  ): Promise<FolderResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/folders`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return FolderResponseSchema.parse(raw);
  }

  async listFolders(workspaceId: string, options?: RequestOptions): Promise<FolderListResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/folders`,
      { method: 'GET' },
      options
    );
    return FolderListResponseSchema.parse(raw);
  }

  async getFolder(
    workspaceId: string,
    folderId: string,
    options?: RequestOptions
  ): Promise<FolderResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/folders/${folderId}`,
      { method: 'GET' },
      options
    );
    return FolderResponseSchema.parse(raw);
  }

  async updateFolder(
    workspaceId: string,
    folderId: string,
    request: UpdateFolderRequest,
    options?: RequestOptions
  ): Promise<FolderResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/folders/${folderId}`,
      { method: 'PATCH', body: JSON.stringify(request) },
      options
    );
    return FolderResponseSchema.parse(raw);
  }

  async moveFolder(
    workspaceId: string,
    folderId: string,
    request: MoveFolderRequest,
    options?: RequestOptions
  ): Promise<FolderResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/folders/${folderId}/move`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return FolderResponseSchema.parse(raw);
  }

  async reorderFolder(
    workspaceId: string,
    folderId: string,
    request: ReorderFolderRequest,
    options?: RequestOptions
  ): Promise<FolderResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/folders/${folderId}/reorder`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return FolderResponseSchema.parse(raw);
  }

  async archiveFolder(
    workspaceId: string,
    folderId: string,
    request: ArchiveFolderRequest,
    options?: RequestOptions
  ): Promise<FolderResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/folders/${folderId}/archive`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return FolderResponseSchema.parse(raw);
  }

  async pinFolder(
    workspaceId: string,
    folderId: string,
    request: PinFolderRequest,
    options?: RequestOptions
  ): Promise<FolderResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/folders/${folderId}/pin`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return FolderResponseSchema.parse(raw);
  }

  async trashFolder(
    workspaceId: string,
    folderId: string,
    request: DeleteFolderRequest,
    options?: RequestOptions
  ): Promise<FolderDeleteResult> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/folders/${folderId}/trash`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return FolderDeleteResultSchema.parse(raw);
  }

  async restoreFolder(
    workspaceId: string,
    folderId: string,
    request: RestoreFolderRequest,
    options?: RequestOptions
  ): Promise<FolderResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/folders/${folderId}/restore`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return FolderResponseSchema.parse(raw);
  }

  async rebalanceFolders(
    workspaceId: string,
    request: RebalanceSiblingsRequest,
    options?: RequestOptions
  ): Promise<{ data: Array<{ id: string; rank: string; revision: number }> }> {
    const raw = await this.request<{ data: Array<{ id: string; rank: string; revision: number }> }>(
      `/v1/workspaces/${workspaceId}/folders/rebalance`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return raw;
  }

  // Tags
  async createTag(
    workspaceId: string,
    request: CreateTagRequest,
    options?: RequestOptions
  ): Promise<TagResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/tags`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return TagResponseSchema.parse(raw);
  }

  async listTags(workspaceId: string, options?: RequestOptions): Promise<TagListResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/tags`,
      { method: 'GET' },
      options
    );
    return TagListResponseSchema.parse(raw);
  }

  async updateTag(
    workspaceId: string,
    tagId: string,
    request: UpdateTagRequest,
    options?: RequestOptions
  ): Promise<TagResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/tags/${tagId}`,
      { method: 'PATCH', body: JSON.stringify(request) },
      options
    );
    return TagResponseSchema.parse(raw);
  }

  async deleteTag(workspaceId: string, tagId: string, options?: RequestOptions): Promise<void> {
    await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/tags/${tagId}`,
      { method: 'DELETE' },
      options
    );
  }

  // Item Tags
  async addItemTag(
    workspaceId: string,
    itemId: string,
    request: AddItemTagRequest,
    options?: RequestOptions
  ): Promise<void> {
    await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/items/${itemId}/tags`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
  }

  async removeItemTag(
    workspaceId: string,
    itemId: string,
    tagId: string,
    options?: RequestOptions
  ): Promise<void> {
    await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/items/${itemId}/tags/${tagId}`,
      { method: 'DELETE' },
      options
    );
  }

  async listItemTags(
    workspaceId: string,
    itemId: string,
    options?: RequestOptions
  ): Promise<ItemTagListResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/items/${itemId}/tags`,
      { method: 'GET' },
      options
    );
    return ItemTagListResponseSchema.parse(raw);
  }

  // Item Links
  async createItemLink(
    workspaceId: string,
    itemId: string,
    request: CreateItemLinkRequest,
    options?: RequestOptions
  ): Promise<ItemLinkResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/items/${itemId}/links`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return ItemLinkResponseSchema.parse(raw);
  }

  async deleteItemLink(
    workspaceId: string,
    itemId: string,
    targetItemId: string,
    linkType?: string,
    options?: RequestOptions
  ): Promise<void> {
    const params = new URLSearchParams();
    params.set('targetItemId', targetItemId);
    if (linkType) params.set('linkType', linkType);
    await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/items/${itemId}/links?${params.toString()}`,
      { method: 'DELETE' },
      options
    );
  }

  async listItemLinks(
    workspaceId: string,
    itemId: string,
    options?: RequestOptions
  ): Promise<ItemLinkListResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/items/${itemId}/links`,
      { method: 'GET' },
      options
    );
    return ItemLinkListResponseSchema.parse(raw);
  }

  // --- Notes (Phase 16) ---

  async createNote(
    workspaceId: string,
    request: CreateNoteRequest,
    options?: RequestOptions
  ): Promise<NoteResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/notes`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return NoteResponseSchema.parse(raw);
  }

  async getNote(
    workspaceId: string,
    noteId: string,
    options?: RequestOptions
  ): Promise<NoteResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/notes/${noteId}`,
      { method: 'GET' },
      options
    );
    return NoteResponseSchema.parse(raw);
  }

  async listNotes(
    workspaceId: string,
    query?: Partial<NoteListQuery>,
    options?: RequestOptions
  ): Promise<NoteListResponse> {
    const params = new URLSearchParams();
    if (query?.folderId !== undefined) {
      if (query.folderId === null) {
        params.set('folderId', 'null');
      } else {
        params.set('folderId', query.folderId);
      }
    }
    if (query?.isArchived !== undefined) {
      params.set('isArchived', String(query.isArchived));
    }
    if (query?.search) {
      params.set('search', query.search);
    }
    if (query?.limit !== undefined) {
      params.set('limit', String(query.limit));
    }
    if (query?.cursor) {
      params.set('cursor', query.cursor);
    }
    const qs = params.toString() ? `?${params.toString()}` : '';
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/notes${qs}`,
      { method: 'GET' },
      options
    );
    return NoteListResponseSchema.parse(raw);
  }

  async updateNote(
    workspaceId: string,
    noteId: string,
    request: UpdateNoteRequest,
    options?: RequestOptions
  ): Promise<NoteResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/notes/${noteId}`,
      { method: 'PATCH', body: JSON.stringify(request) },
      options
    );
    return NoteResponseSchema.parse(raw);
  }

  async trashNote(
    workspaceId: string,
    noteId: string,
    options?: RequestOptions
  ): Promise<{ data: { id: string; revision: number }; meta: { timestamp: string } }> {
    const raw = await this.request<{
      data: { id: string; revision: number };
      meta: { timestamp: string };
    }>(`/v1/workspaces/${workspaceId}/notes/${noteId}/trash`, { method: 'POST' }, options);
    return raw;
  }

  async restoreNote(
    workspaceId: string,
    noteId: string,
    options?: RequestOptions
  ): Promise<NoteResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/notes/${noteId}/restore`,
      { method: 'POST' },
      options
    );
    return NoteResponseSchema.parse(raw);
  }

  // --- Task Module (Phase 18) ---

  async createTask(
    workspaceId: string,
    request: CreateTaskRequest,
    options?: RequestOptions
  ): Promise<TaskResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/tasks`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return TaskResponseSchema.parse(raw);
  }

  async getTask(
    workspaceId: string,
    taskId: string,
    options?: RequestOptions
  ): Promise<TaskResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/tasks/${taskId}`,
      { method: 'GET' },
      options
    );
    return TaskResponseSchema.parse(raw);
  }

  async listTasks(
    workspaceId: string,
    query?: TaskListQuery,
    options?: RequestOptions
  ): Promise<TaskListResponse> {
    const params = new URLSearchParams();
    if (query?.folderId !== undefined) {
      if (query.folderId === null) params.set('folderId', 'null');
      else params.set('folderId', query.folderId);
    }
    if (query?.status) params.set('status', query.status);
    if (query?.priority) params.set('priority', query.priority);
    if (query?.parentId !== undefined) {
      if (query.parentId === null) params.set('parentId', 'null');
      else params.set('parentId', query.parentId);
    }
    if (query?.tag) params.set('tag', query.tag);
    if (query?.filter) params.set('filter', query.filter);
    if (query?.userTimezone) params.set('userTimezone', query.userTimezone);
    if (query?.sortBy) params.set('sortBy', query.sortBy);
    if (query?.sortDirection) params.set('sortDirection', query.sortDirection);
    if (query?.limit !== undefined) params.set('limit', String(query.limit));
    if (query?.cursor) params.set('cursor', query.cursor);

    const qs = params.toString() ? `?${params.toString()}` : '';
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/tasks${qs}`,
      { method: 'GET' },
      options
    );
    return TaskListResponseSchema.parse(raw);
  }

  async updateTask(
    workspaceId: string,
    taskId: string,
    request: UpdateTaskRequest,
    options?: RequestOptions
  ): Promise<TaskResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/tasks/${taskId}`,
      { method: 'PATCH', body: JSON.stringify(request) },
      options
    );
    return TaskResponseSchema.parse(raw);
  }

  async completeTask(
    workspaceId: string,
    taskId: string,
    request?: CompleteTaskRequest,
    options?: RequestOptions
  ): Promise<TaskResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/tasks/${taskId}/complete`,
      { method: 'POST', body: JSON.stringify(request || {}) },
      options
    );
    return TaskResponseSchema.parse(raw);
  }

  async reopenTask(
    workspaceId: string,
    taskId: string,
    request?: ReopenTaskRequest,
    options?: RequestOptions
  ): Promise<TaskResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/tasks/${taskId}/reopen`,
      { method: 'POST', body: JSON.stringify(request || {}) },
      options
    );
    return TaskResponseSchema.parse(raw);
  }

  async trashTask(
    workspaceId: string,
    taskId: string,
    options?: RequestOptions
  ): Promise<{
    data: { id: string; trashed: boolean; revision: number };
    meta: { requestId: string };
  }> {
    const raw = await this.request<{
      data: { id: string; trashed: boolean; revision: number };
      meta: { requestId: string };
    }>(`/v1/workspaces/${workspaceId}/tasks/${taskId}`, { method: 'DELETE' }, options);
    return raw;
  }

  async restoreTask(
    workspaceId: string,
    taskId: string,
    options?: RequestOptions
  ): Promise<TaskResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/tasks/${taskId}/restore`,
      { method: 'POST' },
      options
    );
    return TaskResponseSchema.parse(raw);
  }

  // --- Routine Module (Phase 20) ---

  async createRoutine(
    workspaceId: string,
    request: CreateRoutineRequest,
    options?: RequestOptions
  ): Promise<RoutineResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/routines`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return RoutineResponseSchema.parse(raw);
  }

  async getRoutine(
    workspaceId: string,
    routineId: string,
    options?: RequestOptions
  ): Promise<RoutineResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/routines/${routineId}`,
      { method: 'GET' },
      options
    );
    return RoutineResponseSchema.parse(raw);
  }

  async listRoutines(
    workspaceId: string,
    query?: RoutineListQuery,
    options?: RequestOptions
  ): Promise<RoutineListResponse> {
    const params = new URLSearchParams();
    if (query?.folderId !== undefined) {
      if (query.folderId === null) params.set('folderId', 'null');
      else params.set('folderId', query.folderId);
    }
    if (query?.includeArchived !== undefined) {
      params.set('includeArchived', String(query.includeArchived));
    }
    if (query?.includePaused !== undefined) {
      params.set('includePaused', String(query.includePaused));
    }
    if (query?.limit !== undefined) params.set('limit', String(query.limit));
    if (query?.cursor) params.set('cursor', query.cursor);

    const qs = params.toString() ? `?${params.toString()}` : '';
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/routines${qs}`,
      { method: 'GET' },
      options
    );
    return RoutineListResponseSchema.parse(raw);
  }

  async updateRoutine(
    workspaceId: string,
    routineId: string,
    request: UpdateRoutineRequest,
    options?: RequestOptions
  ): Promise<RoutineResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/routines/${routineId}`,
      { method: 'PATCH', body: JSON.stringify(request) },
      options
    );
    return RoutineResponseSchema.parse(raw);
  }

  async trashRoutine(
    workspaceId: string,
    routineId: string,
    baseRevision: number,
    options?: RequestOptions
  ): Promise<{ data: { id: string; revision: number; seq: number }; meta: { requestId: string } }> {
    const raw = await this.request<{
      data: { id: string; revision: number; seq: number };
      meta: { requestId: string };
    }>(
      `/v1/workspaces/${workspaceId}/routines/${routineId}`,
      { method: 'DELETE', body: JSON.stringify({ baseRevision }) },
      options
    );
    return raw;
  }

  async restoreRoutine(
    workspaceId: string,
    routineId: string,
    baseRevision: number,
    options?: RequestOptions
  ): Promise<RoutineResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/routines/${routineId}/restore`,
      { method: 'POST', body: JSON.stringify({ baseRevision }) },
      options
    );
    return RoutineResponseSchema.parse(raw);
  }

  async generateOccurrences(
    workspaceId: string,
    query: GenerateOccurrencesQuery,
    options?: RequestOptions
  ): Promise<RoutineOccurrenceListResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/routines/generate-occurrences`,
      { method: 'POST', body: JSON.stringify(query) },
      options
    );
    return RoutineOccurrenceListResponseSchema.parse(raw);
  }

  async listOccurrences(
    workspaceId: string,
    query: GenerateOccurrencesQuery,
    options?: RequestOptions
  ): Promise<RoutineOccurrenceListResponse> {
    const params = new URLSearchParams();
    params.set('startDate', query.startDate);
    params.set('endDate', query.endDate);
    if (query.routineId) params.set('routineId', query.routineId);

    const qs = `?${params.toString()}`;
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/routines/occurrences${qs}`,
      { method: 'GET' },
      options
    );
    return RoutineOccurrenceListResponseSchema.parse(raw);
  }

  async completeOccurrence(
    workspaceId: string,
    occurrenceId: string,
    request: CompleteOccurrenceRequest,
    options?: RequestOptions
  ): Promise<RoutineOccurrenceResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/routines/occurrences/${occurrenceId}/complete`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return RoutineOccurrenceResponseSchema.parse(raw);
  }

  async skipOccurrence(
    workspaceId: string,
    occurrenceId: string,
    request: SkipOccurrenceRequest,
    options?: RequestOptions
  ): Promise<RoutineOccurrenceResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/routines/occurrences/${occurrenceId}/skip`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return RoutineOccurrenceResponseSchema.parse(raw);
  }

  async reopenOccurrence(
    workspaceId: string,
    occurrenceId: string,
    request: ReopenOccurrenceRequest,
    options?: RequestOptions
  ): Promise<RoutineOccurrenceResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/routines/occurrences/${occurrenceId}/reopen`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return RoutineOccurrenceResponseSchema.parse(raw);
  }

  // --- Journal Module (Phase 22) ---

  async createJournalEntry(
    workspaceId: string,
    request: CreateJournalEntryRequest,
    options?: RequestOptions
  ): Promise<JournalEntryResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/journal`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return JournalEntryResponseSchema.parse(raw);
  }

  async getJournalEntry(
    workspaceId: string,
    journalId: string,
    options?: RequestOptions
  ): Promise<JournalEntryResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/journal/${journalId}`,
      { method: 'GET' },
      options
    );
    return JournalEntryResponseSchema.parse(raw);
  }

  async listJournalEntries(
    workspaceId: string,
    query?: JournalEntryListQuery,
    options?: RequestOptions
  ): Promise<JournalEntryListResponse> {
    const params = new URLSearchParams();
    if (query?.folderId !== undefined) {
      params.set('folderId', query.folderId);
    }
    if (query?.date) params.set('date', query.date);
    if (query?.startDate) params.set('startDate', query.startDate);
    if (query?.endDate) params.set('endDate', query.endDate);
    if (query?.isDraft !== undefined) params.set('isDraft', String(query.isDraft));
    if (query?.isArchived !== undefined) params.set('isArchived', String(query.isArchived));
    if (query?.tag) params.set('tag', query.tag);
    if (query?.limit !== undefined) params.set('limit', String(query.limit));
    if (query?.cursor) params.set('cursor', query.cursor);

    const qs = params.toString() ? `?${params.toString()}` : '';
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/journal${qs}`,
      { method: 'GET' },
      options
    );
    return JournalEntryListResponseSchema.parse(raw);
  }

  async updateJournalEntry(
    workspaceId: string,
    journalId: string,
    request: UpdateJournalEntryRequest,
    options?: RequestOptions
  ): Promise<JournalEntryResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/journal/${journalId}`,
      { method: 'PATCH', body: JSON.stringify(request) },
      options
    );
    return JournalEntryResponseSchema.parse(raw);
  }

  async trashJournalEntry(
    workspaceId: string,
    journalId: string,
    baseRevision?: number,
    options?: RequestOptions
  ): Promise<{ data: { success: boolean; revision: number }; meta: { requestId: string } }> {
    const raw = await this.request<{
      data: { success: boolean; revision: number };
      meta: { requestId: string };
    }>(
      `/v1/workspaces/${workspaceId}/journal/${journalId}/trash`,
      {
        method: 'POST',
        body: baseRevision !== undefined ? JSON.stringify({ baseRevision }) : undefined,
      },
      options
    );
    return raw;
  }

  async restoreJournalEntry(
    workspaceId: string,
    journalId: string,
    baseRevision?: number,
    options?: RequestOptions
  ): Promise<{
    data: { success: boolean; revision: number; entry?: unknown };
    meta: { requestId: string };
  }> {
    const raw = await this.request<{
      data: { success: boolean; revision: number; entry?: unknown };
      meta: { requestId: string };
    }>(
      `/v1/workspaces/${workspaceId}/journal/${journalId}/restore`,
      {
        method: 'POST',
        body: baseRevision !== undefined ? JSON.stringify({ baseRevision }) : undefined,
      },
      options
    );
    return raw;
  }

  async getReflectionTemplates(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<{ data: unknown; meta: { requestId: string } }> {
    const raw = await this.request<{ data: unknown; meta: { requestId: string } }>(
      `/v1/workspaces/${workspaceId}/journal/templates`,
      { method: 'GET' },
      options
    );
    return raw;
  }

  // --- Files & Storage Lifecycle ---

  async getWorkspaceStorageQuota(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<StorageQuotaResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/files/quota`,
      { method: 'GET' },
      options
    );
    return StorageQuotaResponseSchema.parse(raw);
  }

  async reserveFileUpload(
    workspaceId: string,
    request: ReserveUploadRequest,
    options?: RequestOptions
  ): Promise<ReserveUploadResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/files/reservations`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return ReserveUploadResponseSchema.parse(raw);
  }

  async finalizeFileUpload(
    workspaceId: string,
    reservationId: string,
    request?: FinalizeUploadRequest,
    options?: RequestOptions
  ): Promise<FinalizeUploadResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/files/reservations/${reservationId}/finalize`,
      {
        method: 'POST',
        body: request ? JSON.stringify(request) : undefined,
      },
      options
    );
    return FinalizeUploadResponseSchema.parse(raw);
  }

  async getFileUploadStatus(
    workspaceId: string,
    reservationId: string,
    options?: RequestOptions
  ): Promise<UploadStatusResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/files/reservations/${reservationId}`,
      { method: 'GET' },
      options
    );
    return UploadStatusResponseSchema.parse(raw);
  }

  async cancelFileUploadReservation(
    workspaceId: string,
    reservationId: string,
    options?: RequestOptions
  ): Promise<CancelReservationResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/files/reservations/${reservationId}/cancel`,
      { method: 'POST' },
      options
    );
    return CancelReservationResponseSchema.parse(raw);
  }

  async getFileDownloadCapability(
    workspaceId: string,
    fileId: string,
    options?: RequestOptions
  ): Promise<DownloadCapabilityResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/files/${fileId}/download`,
      { method: 'GET' },
      options
    );
    return DownloadCapabilityResponseSchema.parse(raw);
  }

  async getFileMetadata(
    workspaceId: string,
    fileId: string,
    options?: RequestOptions
  ): Promise<FileItemResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/files/${fileId}`,
      { method: 'GET' },
      options
    );
    return FileItemResponseSchema.parse(raw);
  }

  async deleteFile(
    workspaceId: string,
    fileId: string,
    options?: RequestOptions
  ): Promise<{ data: { success: boolean }; meta: { requestId: string } }> {
    const raw = await this.request<{ data: { success: boolean }; meta: { requestId: string } }>(
      `/v1/workspaces/${workspaceId}/files/${fileId}`,
      { method: 'DELETE' },
      options
    );
    return raw;
  }

  // --- Item Attachments ---

  async linkItemAttachment(
    workspaceId: string,
    itemId: string,
    payload: LinkItemAttachmentRequest,
    options?: RequestOptions
  ): Promise<ItemAttachmentResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/items/${itemId}/attachments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      options
    );
    return ItemAttachmentResponseSchema.parse(raw);
  }

  async listItemAttachments(
    workspaceId: string,
    itemId: string,
    options?: RequestOptions
  ): Promise<ListItemAttachmentsResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/items/${itemId}/attachments`,
      { method: 'GET' },
      options
    );
    return ListItemAttachmentsResponseSchema.parse(raw);
  }

  async unlinkItemAttachment(
    workspaceId: string,
    itemId: string,
    attachmentId: string,
    options?: RequestOptions
  ): Promise<{ data: { success: boolean }; meta: { requestId: string } }> {
    return this.request<{ data: { success: boolean }; meta: { requestId: string } }>(
      `/v1/workspaces/${workspaceId}/items/${itemId}/attachments/${attachmentId}`,
      { method: 'DELETE' },
      options
    );
  }

  // --- Calendar API methods (Phase 26) ---

  async getCalendarFeed(
    workspaceId: string,
    query: CalendarFeedQuery,
    options?: RequestOptions
  ): Promise<CalendarReadModelResponse> {
    const params = new URLSearchParams();
    params.set('startDate', query.startDate);
    params.set('endDate', query.endDate);
    if (query.timezone) params.set('timezone', query.timezone);
    if (query.includeTasks !== undefined) params.set('includeTasks', String(query.includeTasks));
    if (query.includeRoutines !== undefined)
      params.set('includeRoutines', String(query.includeRoutines));
    if (query.includeEvents !== undefined) params.set('includeEvents', String(query.includeEvents));
    if (query.includeJournalIndicators !== undefined)
      params.set('includeJournalIndicators', String(query.includeJournalIndicators));

    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/calendar/feed?${params.toString()}`,
      { method: 'GET' },
      options
    );
    return CalendarReadModelResponseSchema.parse(raw);
  }

  async createCalendarEvent(
    workspaceId: string,
    data: CreateCalendarEventRequest,
    options?: RequestOptions
  ): Promise<CalendarEventResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/calendar/events`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      options
    );
    return CalendarEventResponseSchema.parse(raw);
  }

  async getCalendarEvent(
    workspaceId: string,
    eventId: string,
    options?: RequestOptions
  ): Promise<CalendarEventResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/calendar/events/${eventId}`,
      { method: 'GET' },
      options
    );
    return CalendarEventResponseSchema.parse(raw);
  }

  async updateCalendarEvent(
    workspaceId: string,
    eventId: string,
    data: UpdateCalendarEventRequest,
    options?: RequestOptions
  ): Promise<CalendarEventResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/calendar/events/${eventId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      },
      options
    );
    return CalendarEventResponseSchema.parse(raw);
  }

  async deleteCalendarEvent(
    workspaceId: string,
    eventId: string,
    options?: RequestOptions
  ): Promise<{ data: { success: boolean; eventId: string }; meta?: { requestId: string } }> {
    const raw = await this.request<{
      data: { success: boolean; eventId: string };
      meta?: { requestId: string };
    }>(`/v1/workspaces/${workspaceId}/calendar/events/${eventId}`, { method: 'DELETE' }, options);
    return raw;
  }

  // --- Phase 27: Reminders ---

  async createReminderRule(
    workspaceId: string,
    data: CreateReminderRuleRequest,
    options?: RequestOptions
  ): Promise<ReminderRuleResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/reminders/rules`,
      { method: 'POST', body: JSON.stringify(data) },
      options
    );
    return ReminderRuleResponseSchema.parse(raw);
  }

  async listReminderRules(
    workspaceId: string,
    query?: { targetId?: string },
    options?: RequestOptions
  ): Promise<ReminderRuleListResponse> {
    const params = new URLSearchParams();
    if (query?.targetId) params.set('targetId', query.targetId);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/reminders/rules${qs}`,
      { method: 'GET' },
      options
    );
    return ReminderRuleListResponseSchema.parse(raw);
  }

  async getReminderRule(
    workspaceId: string,
    ruleId: string,
    options?: RequestOptions
  ): Promise<ReminderRuleResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/reminders/rules/${ruleId}`,
      { method: 'GET' },
      options
    );
    return ReminderRuleResponseSchema.parse(raw);
  }

  async updateReminderRule(
    workspaceId: string,
    ruleId: string,
    data: UpdateReminderRuleRequest,
    options?: RequestOptions
  ): Promise<ReminderRuleResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/reminders/rules/${ruleId}`,
      { method: 'PATCH', body: JSON.stringify(data) },
      options
    );
    return ReminderRuleResponseSchema.parse(raw);
  }

  async deleteReminderRule(
    workspaceId: string,
    ruleId: string,
    options?: RequestOptions
  ): Promise<{ data: { success: boolean; id: string }; meta?: { requestId: string } }> {
    const raw = await this.request<{
      data: { success: boolean; id: string };
      meta?: { requestId: string };
    }>(`/v1/workspaces/${workspaceId}/reminders/rules/${ruleId}`, { method: 'DELETE' }, options);
    return raw;
  }

  async listReminderInstances(
    workspaceId: string,
    query?: { status?: string; targetId?: string },
    options?: RequestOptions
  ): Promise<ReminderInstanceListResponse> {
    const params = new URLSearchParams();
    if (query?.status) params.set('status', query.status);
    if (query?.targetId) params.set('targetId', query.targetId);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/reminders/instances${qs}`,
      { method: 'GET' },
      options
    );
    return ReminderInstanceListResponseSchema.parse(raw);
  }

  async snoozeReminderInstance(
    workspaceId: string,
    instanceId: string,
    data: SnoozeReminderRequest,
    options?: RequestOptions
  ): Promise<ReminderInstanceResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/reminders/instances/${instanceId}/snooze`,
      { method: 'POST', body: JSON.stringify(data) },
      options
    );
    return ReminderInstanceResponseSchema.parse(raw);
  }

  async recordDeliveryReceipt(
    workspaceId: string,
    deliveryId: string,
    data: RecordDeliveryReceiptRequest,
    options?: RequestOptions
  ): Promise<ReminderDeliveryResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/reminders/deliveries/${deliveryId}/receipt`,
      { method: 'POST', body: JSON.stringify(data) },
      options
    );
    return ReminderDeliveryResponseSchema.parse(raw);
  }

  // --- Devices & Local Reminders (Phase 28) ---

  async registerDevice(
    data: RegisterDeviceRequest,
    options?: RequestOptions
  ): Promise<DeviceResponse> {
    const raw = await this.request<unknown>(
      '/v1/devices',
      { method: 'POST', body: JSON.stringify(data) },
      options
    );
    return DeviceResponseSchema.parse(raw);
  }

  async deactivateDevice(
    deviceId: string,
    options?: RequestOptions
  ): Promise<{ data: { success: boolean; id: string }; meta?: { requestId: string } }> {
    const raw = await this.request<{
      data: { success: boolean; id: string };
      meta?: { requestId: string };
    }>(`/v1/devices/${deviceId}`, { method: 'DELETE' }, options);
    return raw;
  }

  async listUserDevices(options?: RequestOptions): Promise<DeviceListResponse> {
    const raw = await this.request<unknown>('/v1/devices', { method: 'GET' }, options);
    return DeviceListResponseSchema.parse(raw);
  }

  async acknowledgeDeviceSchedule(
    workspaceId: string,
    data: AcknowledgeDeviceScheduleRequest,
    options?: RequestOptions
  ): Promise<DeviceScheduleResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/reminders/schedules/acknowledge`,
      { method: 'POST', body: JSON.stringify(data) },
      options
    );
    return DeviceScheduleResponseSchema.parse(raw);
  }

  async listDeviceSchedules(
    workspaceId: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<DeviceScheduleListResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/reminders/instances/${instanceId}/schedules`,
      { method: 'GET' },
      options
    );
    return DeviceScheduleListResponseSchema.parse(raw);
  }

  // --- Web Push Subscriptions (Phase 29) ---

  async getVapidPublicKey(options?: RequestOptions): Promise<VapidPublicKeyResponse> {
    const raw = await this.request<unknown>(
      '/v1/web-push/vapid-public-key',
      { method: 'GET' },
      options
    );
    return VapidPublicKeyResponseSchema.parse(raw);
  }

  async registerWebPushSubscription(
    data: RegisterWebPushSubscriptionRequest,
    options?: RequestOptions
  ): Promise<WebPushSubscriptionResponse> {
    const raw = await this.request<unknown>(
      '/v1/web-push/subscriptions',
      { method: 'POST', body: JSON.stringify(data) },
      options
    );
    return WebPushSubscriptionResponseSchema.parse(raw);
  }

  async deactivateWebPushSubscription(
    endpoint: string,
    options?: RequestOptions
  ): Promise<{ success: boolean }> {
    const raw = await this.request<{ success: boolean }>(
      '/v1/web-push/subscriptions',
      { method: 'DELETE', body: JSON.stringify({ endpoint }) },
      options
    );
    return raw;
  }

  async listWebPushSubscriptions(
    options?: RequestOptions
  ): Promise<WebPushSubscriptionListResponse> {
    const raw = await this.request<unknown>(
      '/v1/web-push/subscriptions',
      { method: 'GET' },
      options
    );
    return WebPushSubscriptionListResponseSchema.parse(raw);
  }

  async sendTestWebPushNotification(
    workspaceId: string,
    data?: TestWebPushRequest,
    options?: RequestOptions
  ): Promise<TestWebPushResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/reminders/test-push`,
      { method: 'POST', body: JSON.stringify(data || {}) },
      options
    );
    return TestWebPushResponseSchema.parse(raw);
  }

  // --- Knowledge & Saved Views (Phase 32) ---

  async listSavedViews(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<SavedViewListResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/saved-views`,
      { method: 'GET' },
      options
    );
    return SavedViewListResponseSchema.parse(raw);
  }

  async createSavedView(
    workspaceId: string,
    data: CreateSavedViewRequest,
    options?: RequestOptions
  ): Promise<SavedViewResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/saved-views`,
      { method: 'POST', body: JSON.stringify(data) },
      options
    );
    return SavedViewResponseSchema.parse(raw);
  }

  async getSavedView(
    workspaceId: string,
    viewId: string,
    options?: RequestOptions
  ): Promise<SavedViewResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/saved-views/${encodeURIComponent(viewId)}`,
      { method: 'GET' },
      options
    );
    return SavedViewResponseSchema.parse(raw);
  }

  async updateSavedView(
    workspaceId: string,
    viewId: string,
    data: UpdateSavedViewRequest,
    options?: RequestOptions
  ): Promise<SavedViewResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/saved-views/${encodeURIComponent(viewId)}`,
      { method: 'PATCH', body: JSON.stringify(data) },
      options
    );
    return SavedViewResponseSchema.parse(raw);
  }

  async deleteSavedView(
    workspaceId: string,
    viewId: string,
    options?: RequestOptions
  ): Promise<void> {
    await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/saved-views/${encodeURIComponent(viewId)}`,
      { method: 'DELETE' },
      options
    );
  }

  async getItemResolvedLinks(
    workspaceId: string,
    itemId: string,
    options?: RequestOptions
  ): Promise<ResolvedItemLinkListResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/items/${encodeURIComponent(itemId)}/links/resolved`,
      { method: 'GET' },
      options
    );
    return ResolvedItemLinkListResponseSchema.parse(raw);
  }

  // --- Global Authorized Search ---

  async searchWorkspace(
    workspaceId: string,
    query: SearchQueryInput,
    options?: RequestOptions
  ): Promise<SearchResponse> {
    const params = new URLSearchParams();
    if (query.q) params.set('q', query.q);
    if (query.types && query.types.length > 0) {
      for (const t of query.types) {
        params.append('types', t);
      }
    }
    if (query.folderId) params.set('folderId', query.folderId);
    if (query.tagNames && query.tagNames.length > 0) {
      for (const tag of query.tagNames) {
        params.append('tagNames', tag);
      }
    }
    if (query.startDate) params.set('startDate', query.startDate);
    if (query.endDate) params.set('endDate', query.endDate);
    if (query.includeArchived) params.set('includeArchived', 'true');
    if (query.limit !== undefined) params.set('limit', String(query.limit));
    if (query.offset !== undefined) params.set('offset', String(query.offset));

    const queryString = params.toString();
    const endpoint = `/v1/workspaces/${encodeURIComponent(workspaceId)}/search${queryString ? `?${queryString}` : ''}`;
    const raw = await this.request<unknown>(endpoint, { method: 'GET' }, options);
    return SearchResponseSchema.parse(raw);
  }

  // --- Workspace Portability (Export & Import) ---

  async reauthenticate(
    request: ReauthenticateRequest,
    options?: RequestOptions
  ): Promise<ReauthenticateResponse> {
    const raw = await this.request<unknown>(
      '/v1/auth/reauthenticate',
      {
        method: 'POST',
        body: JSON.stringify(request),
        headers: { 'Content-Type': 'application/json' },
      },
      options
    );
    return ReauthenticateResponseSchema.parse(raw);
  }

  async createWorkspaceExport(
    workspaceId: string,
    request: CreateExportRequest,
    options?: RequestOptions
  ): Promise<CreateExportResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/export`,
      {
        method: 'POST',
        body: JSON.stringify(request),
        headers: {
          'Content-Type': 'application/json',
          'x-reauth-token': request.reauthToken,
        },
      },
      options
    );
    return CreateExportResponseSchema.parse(raw);
  }

  async previewWorkspaceImport(
    workspaceId: string,
    archive: { archiveBase64: string },
    options?: RequestOptions
  ): Promise<ImportPreviewResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/import/preview`,
      {
        method: 'POST',
        body: JSON.stringify(archive),
        headers: { 'Content-Type': 'application/json' },
      },
      options
    );
    return ImportPreviewResponseSchema.parse(raw);
  }

  async executeWorkspaceImport(
    workspaceId: string,
    request: ExecuteImportRequest,
    options?: RequestOptions
  ): Promise<ExecuteImportResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/import/execute`,
      {
        method: 'POST',
        body: JSON.stringify(request),
        headers: { 'Content-Type': 'application/json' },
      },
      options
    );
    return ExecuteImportResponseSchema.parse(raw);
  }

  // --- Phase 36: Account & Workspace Deletion Lifecycle ---

  async requestAccountDeletion(
    body: RequestAccountDeletionBody = {},
    options?: RequestOptions
  ): Promise<RequestAccountDeletionResponse> {
    const raw = await this.request<unknown>(
      `/v1/auth/account-deletion/request`,
      {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json' },
      },
      options
    );
    return RequestAccountDeletionResponseSchema.parse(raw);
  }

  async confirmAccountDeletion(
    body: ConfirmAccountDeletionBody,
    options?: RequestOptions
  ): Promise<ConfirmAccountDeletionResponse> {
    const raw = await this.request<unknown>(
      `/v1/auth/account-deletion/confirm`,
      {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json' },
      },
      options
    );
    return ConfirmAccountDeletionResponseSchema.parse(raw);
  }

  async cancelAccountDeletion(
    body: CancelAccountDeletionBody = {},
    options?: RequestOptions
  ): Promise<CancelAccountDeletionResponse> {
    const raw = await this.request<unknown>(
      `/v1/auth/account-deletion/cancel`,
      {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json' },
      },
      options
    );
    return CancelAccountDeletionResponseSchema.parse(raw);
  }

  async getAccountDeletionStatus(options?: RequestOptions): Promise<AccountDeletionStatusResponse> {
    const raw = await this.request<unknown>(
      `/v1/auth/account-deletion/status`,
      { method: 'GET' },
      options
    );
    return AccountDeletionStatusResponseSchema.parse(raw);
  }

  async deleteWorkspace(
    workspaceId: string,
    body: RequestWorkspaceDeletionBody = {},
    options?: RequestOptions
  ): Promise<RequestWorkspaceDeletionResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/deletion`,
      {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json' },
      },
      options
    );
    return RequestWorkspaceDeletionResponseSchema.parse(raw);
  }

  async submitPublicDeletionRequest(
    body: PublicDeletionRequestSubmission,
    options?: RequestOptions
  ): Promise<PublicDeletionRequestResponse> {
    const raw = await this.request<unknown>(
      `/v1/public/account-deletion-request`,
      {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json' },
      },
      options
    );
    return PublicDeletionRequestResponseSchema.parse(raw);
  }

  async verifyPublicDeletionRequest(
    body: VerifyPublicDeletionRequestBody,
    options?: RequestOptions
  ): Promise<VerifyPublicDeletionResponse> {
    const raw = await this.request<unknown>(
      `/v1/public/account-deletion-request/verify`,
      {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json' },
      },
      options
    );
    return VerifyPublicDeletionResponseSchema.parse(raw);
  }

  // --- Expenses (Phase 39) ---

  async createExpenseCategory(
    workspaceId: string,
    body: CreateExpenseCategoryBody,
    options?: RequestOptions
  ): Promise<ExpenseCategoryResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/expenses/categories`,
      { method: 'POST', body: JSON.stringify(body) },
      options
    );
    return ExpenseCategoryResponseSchema.parse(raw);
  }

  async listExpenseCategories(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<ExpenseCategoryListResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/expenses/categories`,
      { method: 'GET' },
      options
    );
    return ExpenseCategoryListResponseSchema.parse(raw);
  }

  async updateExpenseCategory(
    workspaceId: string,
    categoryId: string,
    body: UpdateExpenseCategoryBody,
    options?: RequestOptions
  ): Promise<ExpenseCategoryResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/expenses/categories/${categoryId}`,
      { method: 'PATCH', body: JSON.stringify(body) },
      options
    );
    return ExpenseCategoryResponseSchema.parse(raw);
  }

  async deleteExpenseCategory(
    workspaceId: string,
    categoryId: string,
    options?: RequestOptions
  ): Promise<{ data: { success: boolean; id: string } }> {
    return this.request<{ data: { success: boolean; id: string } }>(
      `/v1/workspaces/${workspaceId}/expenses/categories/${categoryId}`,
      { method: 'DELETE' },
      options
    );
  }

  async createExpense(
    workspaceId: string,
    body: CreateExpenseBody,
    options?: RequestOptions
  ): Promise<ExpenseResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/expenses`,
      { method: 'POST', body: JSON.stringify(body) },
      options
    );
    return ExpenseResponseSchema.parse(raw);
  }

  async getExpense(
    workspaceId: string,
    expenseId: string,
    options?: RequestOptions
  ): Promise<ExpenseResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/expenses/${expenseId}`,
      { method: 'GET' },
      options
    );
    return ExpenseResponseSchema.parse(raw);
  }

  async listExpenses(
    workspaceId: string,
    query?: ExpenseListQuery,
    options?: RequestOptions
  ): Promise<ExpenseListResponse> {
    const q = new URLSearchParams();
    if (query?.year) q.set('year', String(query.year));
    if (query?.month) q.set('month', String(query.month));
    if (query?.startDate) q.set('startDate', query.startDate);
    if (query?.endDate) q.set('endDate', query.endDate);
    if (query?.kind) q.set('kind', query.kind);
    if (query?.categoryId) q.set('categoryId', query.categoryId);
    if (query?.currency) q.set('currency', query.currency);
    if (query?.folderId) q.set('folderId', query.folderId);
    if (query?.limit) q.set('limit', String(query.limit));
    if (query?.cursor) q.set('cursor', query.cursor);

    const queryString = q.toString();
    const path = `/v1/workspaces/${workspaceId}/expenses${queryString ? `?${queryString}` : ''}`;
    const raw = await this.request<unknown>(path, { method: 'GET' }, options);
    return ExpenseListResponseSchema.parse(raw);
  }

  async updateExpense(
    workspaceId: string,
    expenseId: string,
    body: UpdateExpenseBody,
    options?: RequestOptions
  ): Promise<ExpenseResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/expenses/${expenseId}`,
      { method: 'PATCH', body: JSON.stringify(body) },
      options
    );
    return ExpenseResponseSchema.parse(raw);
  }

  async trashExpense(
    workspaceId: string,
    expenseId: string,
    options?: RequestOptions
  ): Promise<{ data: { success: boolean; id: string; seq: number } }> {
    return this.request<{ data: { success: boolean; id: string; seq: number } }>(
      `/v1/workspaces/${workspaceId}/expenses/${expenseId}/trash`,
      { method: 'POST' },
      options
    );
  }

  async restoreExpense(
    workspaceId: string,
    expenseId: string,
    options?: RequestOptions
  ): Promise<{ data: { success: boolean; id: string; seq: number } }> {
    return this.request<{ data: { success: boolean; id: string; seq: number } }>(
      `/v1/workspaces/${workspaceId}/expenses/${expenseId}/restore`,
      { method: 'POST' },
      options
    );
  }

  async getExpenseMonthlySummary(
    workspaceId: string,
    params: { year: number; month: number },
    options?: RequestOptions
  ): Promise<ExpenseMonthlySummaryResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/expenses/summary?year=${params.year}&month=${params.month}`,
      { method: 'GET' },
      options
    );
    return ExpenseMonthlySummaryResponseSchema.parse(raw);
  }

  async createExpenseRecurringTemplate(
    workspaceId: string,
    body: CreateExpenseRecurringTemplateBody,
    options?: RequestOptions
  ): Promise<ExpenseRecurringTemplateResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/expenses/recurring`,
      { method: 'POST', body: JSON.stringify(body) },
      options
    );
    return ExpenseRecurringTemplateResponseSchema.parse(raw);
  }

  async listExpenseRecurringTemplates(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<ExpenseRecurringTemplateListResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/expenses/recurring`,
      { method: 'GET' },
      options
    );
    return ExpenseRecurringTemplateListResponseSchema.parse(raw);
  }

  async generateRecurringOccurrences(
    workspaceId: string,
    body: { untilDate: string },
    options?: RequestOptions
  ): Promise<{ data: { generatedCount: number; expenseIds: string[] } }> {
    return this.request<{ data: { generatedCount: number; expenseIds: string[] } }>(
      `/v1/workspaces/${workspaceId}/expenses/recurring/generate`,
      { method: 'POST', body: JSON.stringify(body) },
      options
    );
  }

  async createExpenseBudget(
    workspaceId: string,
    body: CreateExpenseBudgetBody,
    options?: RequestOptions
  ): Promise<ExpenseBudgetResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/expenses/budgets`,
      { method: 'POST', body: JSON.stringify(body) },
      options
    );
    return ExpenseBudgetResponseSchema.parse(raw);
  }

  async listExpenseBudgets(
    workspaceId: string,
    query?: { period?: string; currency?: string },
    options?: RequestOptions
  ): Promise<ExpenseBudgetListResponse> {
    const searchParams = new URLSearchParams();
    if (query?.period) searchParams.set('period', query.period);
    if (query?.currency) searchParams.set('currency', query.currency);
    const qs = searchParams.toString() ? `?${searchParams.toString()}` : '';

    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/expenses/budgets${qs}`,
      { method: 'GET' },
      options
    );
    return ExpenseBudgetListResponseSchema.parse(raw);
  }

  async updateExpenseBudget(
    workspaceId: string,
    budgetId: string,
    body: UpdateExpenseBudgetBody,
    options?: RequestOptions
  ): Promise<ExpenseBudgetResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/expenses/budgets/${budgetId}`,
      { method: 'PATCH', body: JSON.stringify(body) },
      options
    );
    return ExpenseBudgetResponseSchema.parse(raw);
  }

  async deleteExpenseBudget(
    workspaceId: string,
    budgetId: string,
    options?: RequestOptions
  ): Promise<{ data: { success: boolean; id: string } }> {
    return this.request<{ data: { success: boolean; id: string } }>(
      `/v1/workspaces/${workspaceId}/expenses/budgets/${budgetId}`,
      { method: 'DELETE' },
      options
    );
  }

  async exportExpensesCsv(
    workspaceId: string,
    filter?: ExpenseExportQuery,
    options?: RequestOptions
  ): Promise<string> {
    const searchParams = new URLSearchParams();
    if (filter?.startDate) searchParams.set('startDate', filter.startDate);
    if (filter?.endDate) searchParams.set('endDate', filter.endDate);
    if (filter?.categoryId) searchParams.set('categoryId', filter.categoryId);
    if (filter?.currency) searchParams.set('currency', filter.currency);
    if (filter?.kind) searchParams.set('kind', filter.kind);
    const qs = searchParams.toString() ? `?${searchParams.toString()}` : '';

    const url = `${this.baseUrl}/v1/workspaces/${workspaceId}/expenses/export${qs}`;
    const token = await this.resolveToken();
    const headers: Record<string, string> = {
      ...(options?.headers || {}),
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const response = await this.fetch(url, {
      method: 'GET',
      headers,
    });
    if (!response.ok) {
      await this.handleErrorResponse(response);
    }
    return response.text();
  }

  // --- Custom Sections API methods (Phase 42) ---

  async createCustomSection(
    workspaceId: string,
    payload: CreateCustomSectionRequest,
    options?: RequestOptions
  ): Promise<CustomSectionResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-sections`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      options
    );
    return CustomSectionResponseSchema.parse(raw);
  }

  async listCustomSections(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<ListCustomSectionsResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-sections`,
      { method: 'GET' },
      options
    );
    return ListCustomSectionsResponseSchema.parse(raw);
  }

  async getCustomSection(
    workspaceId: string,
    sectionId: string,
    options?: RequestOptions
  ): Promise<CustomSectionResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-sections/${sectionId}`,
      { method: 'GET' },
      options
    );
    return CustomSectionResponseSchema.parse(raw);
  }

  async updateCustomSection(
    workspaceId: string,
    sectionId: string,
    payload: UpdateCustomSectionRequest,
    options?: RequestOptions
  ): Promise<CustomSectionResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-sections/${sectionId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      options
    );
    return CustomSectionResponseSchema.parse(raw);
  }

  async deleteCustomSection(
    workspaceId: string,
    sectionId: string,
    options?: RequestOptions
  ): Promise<{ data: { success: boolean }; meta: { requestId: string } }> {
    return this.request<{ data: { success: boolean }; meta: { requestId: string } }>(
      `/v1/workspaces/${workspaceId}/custom-sections/${sectionId}`,
      { method: 'DELETE' },
      options
    );
  }

  async createCustomSectionSchema(
    workspaceId: string,
    sectionId: string,
    payload: CreateCustomSectionSchemaRequest,
    options?: RequestOptions
  ): Promise<CustomSectionSchemaResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-sections/${sectionId}/schemas`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      options
    );
    return CustomSectionSchemaResponseSchema.parse(raw);
  }

  async getCustomSectionSchema(
    workspaceId: string,
    sectionId: string,
    version: number,
    options?: RequestOptions
  ): Promise<CustomSectionSchemaResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-sections/${sectionId}/schemas/${version}`,
      { method: 'GET' },
      options
    );
    return CustomSectionSchemaResponseSchema.parse(raw);
  }

  async createCustomSectionRecord(
    workspaceId: string,
    sectionId: string,
    payload: CreateCustomSectionRecordRequest,
    options?: RequestOptions
  ): Promise<CustomSectionRecordResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-sections/${sectionId}/records`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      options
    );
    return CustomSectionRecordResponseSchema.parse(raw);
  }

  async listCustomSectionRecords(
    workspaceId: string,
    sectionId: string,
    options?: RequestOptions
  ): Promise<ListCustomSectionRecordsResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-sections/${sectionId}/records`,
      { method: 'GET' },
      options
    );
    return ListCustomSectionRecordsResponseSchema.parse(raw);
  }

  async getCustomSectionRecord(
    workspaceId: string,
    sectionId: string,
    recordId: string,
    options?: RequestOptions
  ): Promise<CustomSectionRecordResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-sections/${sectionId}/records/${recordId}`,
      { method: 'GET' },
      options
    );
    return CustomSectionRecordResponseSchema.parse(raw);
  }

  async updateCustomSectionRecord(
    workspaceId: string,
    sectionId: string,
    recordId: string,
    payload: UpdateCustomSectionRecordRequest,
    options?: RequestOptions
  ): Promise<CustomSectionRecordResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-sections/${sectionId}/records/${recordId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      options
    );
    return CustomSectionRecordResponseSchema.parse(raw);
  }

  async deleteCustomSectionRecord(
    workspaceId: string,
    sectionId: string,
    recordId: string,
    options?: RequestOptions
  ): Promise<{ data: { success: boolean }; meta: { requestId: string } }> {
    return this.request<{ data: { success: boolean }; meta: { requestId: string } }>(
      `/v1/workspaces/${workspaceId}/custom-sections/${sectionId}/records/${recordId}`,
      { method: 'DELETE' },
      options
    );
  }

  async queryExistingRecordView(
    workspaceId: string,
    sectionId: string,
    blockId: string,
    query?: QueryExistingRecordViewRequest,
    options?: RequestOptions
  ): Promise<QueryExistingRecordViewResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-sections/${sectionId}/views/${blockId}/query`,
      {
        method: 'POST',
        body: JSON.stringify(query || {}),
      },
      options
    );
    return QueryExistingRecordViewResponseSchema.parse(raw);
  }

  async previewCustomSectionSchema(
    workspaceId: string,
    sectionId: string,
    payload: PreviewSchemaMigrationRequest,
    options?: RequestOptions
  ): Promise<SchemaMigrationPreviewResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-sections/${sectionId}/schemas/preview`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      options
    );
    return SchemaMigrationPreviewResponseSchema.parse(raw);
  }

  async createCustomSectionTemplate(
    workspaceId: string,
    payload: CreateCustomSectionTemplateRequest,
    options?: RequestOptions
  ): Promise<CustomSectionTemplateResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-section-templates`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      options
    );
    return CustomSectionTemplateResponseSchema.parse(raw);
  }

  async listCustomSectionTemplates(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<ListCustomSectionTemplatesResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-section-templates`,
      { method: 'GET' },
      options
    );
    return ListCustomSectionTemplatesResponseSchema.parse(raw);
  }

  async getCustomSectionTemplate(
    workspaceId: string,
    templateId: string,
    options?: RequestOptions
  ): Promise<CustomSectionTemplateResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/custom-section-templates/${templateId}`,
      { method: 'GET' },
      options
    );
    return CustomSectionTemplateResponseSchema.parse(raw);
  }

  async deleteCustomSectionTemplate(
    workspaceId: string,
    templateId: string,
    options?: RequestOptions
  ): Promise<{ data: { success: boolean }; meta: { requestId: string } }> {
    return this.request<{ data: { success: boolean }; meta: { requestId: string } }>(
      `/v1/workspaces/${workspaceId}/custom-section-templates/${templateId}`,
      { method: 'DELETE' },
      options
    );
  }

  // --- Drive selected-file connector (Phase 49) ---

  async getDriveConnection(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<DriveConnectionStatusResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/drive/connection`,
      { method: 'GET' },
      options
    );
    return DriveConnectionStatusResponseSchema.parse(raw);
  }

  async startDriveConnect(
    workspaceId: string,
    request: StartDriveConnectRequest,
    options?: RequestOptions
  ): Promise<StartDriveConnectResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/drive/connect/start`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return StartDriveConnectResponseSchema.parse(raw);
  }

  async completeDriveConnect(
    workspaceId: string,
    request: CompleteDriveConnectRequest,
    options?: RequestOptions
  ): Promise<CompleteDriveConnectResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/drive/connect/complete`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return CompleteDriveConnectResponseSchema.parse(raw);
  }

  async disconnectDrive(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<DisconnectDriveResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/drive/disconnect`,
      { method: 'POST', body: JSON.stringify({ reason: 'local_disconnect' }) },
      options
    );
    return DisconnectDriveResponseSchema.parse(raw);
  }

  async getDrivePickerToken(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<DrivePickerTokenResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/drive/picker-token`,
      { method: 'GET' },
      options
    );
    return DrivePickerTokenResponseSchema.parse(raw);
  }

  async listDriveLinkedFiles(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<ListDriveLinkedFilesResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/drive/files`,
      { method: 'GET' },
      options
    );
    return ListDriveLinkedFilesResponseSchema.parse(raw);
  }

  async selectDriveFile(
    workspaceId: string,
    request: DriveSelectFileRequest,
    options?: RequestOptions
  ): Promise<DriveSelectFileResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/drive/files/select`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return DriveSelectFileResponseSchema.parse(raw);
  }

  async unlinkDriveFile(
    workspaceId: string,
    linkedFileId: string,
    options?: RequestOptions
  ): Promise<{
    data: { success: boolean; remoteOriginalDeleted: boolean };
    meta: { requestId: string };
  }> {
    return this.request(
      `/v1/workspaces/${workspaceId}/drive/files/${linkedFileId}`,
      { method: 'DELETE' },
      options
    );
  }

  async acknowledgeDriveOffline(
    workspaceId: string,
    linkedFileId: string,
    options?: RequestOptions
  ): Promise<AcknowledgeDriveOfflineResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/drive/files/${linkedFileId}/acknowledge-offline`,
      { method: 'POST', body: JSON.stringify({}) },
      options
    );
    return AcknowledgeDriveOfflineResponseSchema.parse(raw);
  }

  // --- Phase 51 Rooms ---

  async createRoom(request: CreateRoomRequest, options?: RequestOptions): Promise<RoomResponse> {
    const raw = await this.request<unknown>(
      '/v1/rooms',
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return RoomResponseSchema.parse(raw);
  }

  async listRooms(options?: RequestOptions): Promise<RoomListResponse> {
    const raw = await this.request<unknown>('/v1/rooms', { method: 'GET' }, options);
    return RoomListResponseSchema.parse(raw);
  }

  async getRoom(roomId: string, options?: RequestOptions): Promise<RoomResponse> {
    const raw = await this.request<unknown>(`/v1/rooms/${roomId}`, { method: 'GET' }, options);
    return RoomResponseSchema.parse(raw);
  }

  async createRoomInvitation(
    roomId: string,
    request: CreateRoomInvitationRequest,
    options?: RequestOptions
  ): Promise<RoomInvitationResponse> {
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/invitations`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return RoomInvitationResponseSchema.parse(raw);
  }

  async listRoomInvitations(
    roomId: string,
    options?: RequestOptions
  ): Promise<RoomInvitationListResponse> {
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/invitations`,
      { method: 'GET' },
      options
    );
    return RoomInvitationListResponseSchema.parse(raw);
  }

  async revokeRoomInvitation(
    roomId: string,
    invitationId: string,
    options?: RequestOptions
  ): Promise<{ data: { revoked: boolean }; meta: { requestId: string } }> {
    return this.request(
      `/v1/rooms/${roomId}/invitations/${invitationId}/revoke`,
      { method: 'POST', body: JSON.stringify({}) },
      options
    );
  }

  async previewRoomInvitation(
    token: string,
    options?: RequestOptions
  ): Promise<RoomInvitationPreviewResponse> {
    const raw = await this.request<unknown>(
      `/v1/room-invitations/preview?token=${encodeURIComponent(token)}`,
      { method: 'GET' },
      options
    );
    return RoomInvitationPreviewResponseSchema.parse(raw);
  }

  async acceptRoomInvitation(
    request: AcceptRoomInvitationRequest,
    options?: RequestOptions
  ): Promise<AcceptRoomInvitationResponse> {
    const raw = await this.request<unknown>(
      '/v1/room-invitations/accept',
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return AcceptRoomInvitationResponseSchema.parse(raw);
  }

  async listRoomMembers(roomId: string, options?: RequestOptions): Promise<MemberListResponse> {
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/members`,
      { method: 'GET' },
      options
    );
    return MemberListResponseSchema.parse(raw);
  }

  async updateRoomMemberRole(
    roomId: string,
    userId: string,
    request: UpdateRoomMemberRoleRequest,
    options?: RequestOptions
  ): Promise<MemberResponse> {
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/members/${userId}`,
      { method: 'PATCH', body: JSON.stringify(request) },
      options
    );
    return MemberResponseSchema.parse(raw);
  }

  async removeRoomMember(
    roomId: string,
    userId: string,
    options?: RequestOptions
  ): Promise<{ data: { removed: boolean }; meta: { requestId: string } }> {
    return this.request(`/v1/rooms/${roomId}/members/${userId}`, { method: 'DELETE' }, options);
  }

  async leaveRoom(
    roomId: string,
    options?: RequestOptions
  ): Promise<{ data: { left: boolean }; meta: { requestId: string } }> {
    return this.request(
      `/v1/rooms/${roomId}/leave`,
      { method: 'POST', body: JSON.stringify({}) },
      options
    );
  }

  async transferRoomOwnership(
    roomId: string,
    request: TransferRoomOwnershipRequest,
    options?: RequestOptions
  ): Promise<RoomResponse> {
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/transfer-ownership`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return RoomResponseSchema.parse(raw);
  }

  async archiveRoom(roomId: string, options?: RequestOptions): Promise<RoomResponse> {
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/archive`,
      { method: 'POST', body: JSON.stringify({}) },
      options
    );
    return RoomResponseSchema.parse(raw);
  }

  async previewCopyPersonalItemToRoom(
    request: CopyPersonalItemToRoomRequest,
    options?: RequestOptions
  ): Promise<CopyPersonalItemToRoomPreviewResponse> {
    const raw = await this.request<unknown>(
      '/v1/rooms/copy-preview',
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return CopyPersonalItemToRoomPreviewResponseSchema.parse(raw);
  }

  async copyPersonalItemToRoom(
    request: CopyPersonalItemToRoomRequest,
    options?: RequestOptions
  ): Promise<CopyPersonalItemToRoomResponse> {
    const raw = await this.request<unknown>(
      '/v1/rooms/copy',
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return CopyPersonalItemToRoomResponseSchema.parse(raw);
  }

  /**
   * Phase 52: List approved shared content in a room workspace.
   */
  async listRoomContent(roomId: string, options?: RequestOptions): Promise<RoomContentResponse> {
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/content`,
      { method: 'GET' },
      options
    );
    return RoomContentResponseSchema.parse(raw);
  }

  // --- Phase 53 Room chat ---

  async sendRoomChatMessage(
    roomId: string,
    request: SendRoomChatMessageRequest,
    options?: RequestOptions
  ): Promise<RoomChatMessageResponse> {
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/messages`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return RoomChatMessageResponseSchema.parse(raw);
  }

  async listRoomChatMessages(
    roomId: string,
    query?: { beforeOrder?: number; limit?: number },
    options?: RequestOptions
  ): Promise<RoomChatMessageListResponse> {
    const params = new URLSearchParams();
    if (query?.beforeOrder !== undefined) params.set('beforeOrder', String(query.beforeOrder));
    if (query?.limit !== undefined) params.set('limit', String(query.limit));
    const qs = params.toString();
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/messages${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
      options
    );
    return RoomChatMessageListResponseSchema.parse(raw);
  }

  async editRoomChatMessage(
    roomId: string,
    messageId: string,
    request: EditRoomChatMessageRequest,
    options?: RequestOptions
  ): Promise<RoomChatMessageResponse> {
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/messages/${messageId}`,
      { method: 'PATCH', body: JSON.stringify(request) },
      options
    );
    return RoomChatMessageResponseSchema.parse(raw);
  }

  async deleteRoomChatMessage(
    roomId: string,
    messageId: string,
    options?: RequestOptions
  ): Promise<RoomChatMessageResponse> {
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/messages/${messageId}`,
      { method: 'DELETE' },
      options
    );
    return RoomChatMessageResponseSchema.parse(raw);
  }

  async getRoomChatReadState(
    roomId: string,
    options?: RequestOptions
  ): Promise<RoomChatReadStateResponse> {
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/chat/read-state`,
      { method: 'GET' },
      options
    );
    return RoomChatReadStateResponseSchema.parse(raw);
  }

  async updateRoomChatReadState(
    roomId: string,
    request: UpdateRoomChatReadStateRequest,
    options?: RequestOptions
  ): Promise<RoomChatReadStateResponse> {
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/chat/read-state`,
      { method: 'PUT', body: JSON.stringify(request) },
      options
    );
    return RoomChatReadStateResponseSchema.parse(raw);
  }

  async updateRoomChatMute(
    roomId: string,
    request: UpdateRoomChatMuteRequest,
    options?: RequestOptions
  ): Promise<RoomChatReadStateResponse> {
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/chat/mute`,
      { method: 'PUT', body: JSON.stringify(request) },
      options
    );
    return RoomChatReadStateResponseSchema.parse(raw);
  }

  async listRoomChatEvents(
    roomId: string,
    query?: { sinceOrder?: number; limit?: number },
    options?: RequestOptions
  ): Promise<RoomChatEventsResponse> {
    const params = new URLSearchParams();
    if (query?.sinceOrder !== undefined) params.set('sinceOrder', String(query.sinceOrder));
    if (query?.limit !== undefined) params.set('limit', String(query.limit));
    const qs = params.toString();
    const raw = await this.request<unknown>(
      `/v1/rooms/${roomId}/chat/events${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
      options
    );
    return RoomChatEventsResponseSchema.parse(raw);
  }

  // --- Phase 54 Collaboration safety ---

  async getUgcTermsStatus(options?: RequestOptions): Promise<UgcTermsStatusResponse> {
    const raw = await this.request<unknown>(`/v1/safety/terms`, { method: 'GET' }, options);
    return UgcTermsStatusResponseSchema.parse(raw);
  }

  async acceptUgcTerms(
    request: AcceptUgcTermsRequest,
    options?: RequestOptions
  ): Promise<UgcTermsStatusResponse> {
    const raw = await this.request<unknown>(
      `/v1/safety/terms/accept`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return UgcTermsStatusResponseSchema.parse(raw);
  }

  async createUgcReport(
    request: CreateUgcReportRequest,
    options?: RequestOptions
  ): Promise<UgcReportResponse> {
    const raw = await this.request<unknown>(
      `/v1/safety/reports`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return UgcReportResponseSchema.parse(raw);
  }

  async listUserBlocks(options?: RequestOptions): Promise<UserBlockListResponse> {
    const raw = await this.request<unknown>(`/v1/safety/blocks`, { method: 'GET' }, options);
    return UserBlockListResponseSchema.parse(raw);
  }

  async blockUser(request: BlockUserRequest, options?: RequestOptions): Promise<UserBlockResponse> {
    const raw = await this.request<unknown>(
      `/v1/safety/blocks`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return UserBlockResponseSchema.parse(raw);
  }

  async unblockUser(blockedUserId: string, options?: RequestOptions): Promise<void> {
    await this.request<unknown>(
      `/v1/safety/blocks/${blockedUserId}`,
      { method: 'DELETE' },
      options
    );
  }

  async listModerationReports(options?: RequestOptions): Promise<ModerationReportListResponse> {
    const raw = await this.request<unknown>(
      `/v1/safety/moderation/reports`,
      { method: 'GET' },
      options
    );
    return ModerationReportListResponseSchema.parse(raw);
  }

  async updateModerationReport(
    reportId: string,
    request: UpdateModerationReportRequest,
    options?: RequestOptions
  ): Promise<ModerationReportListResponse> {
    const raw = await this.request<unknown>(
      `/v1/safety/moderation/reports/${reportId}`,
      { method: 'PATCH', body: JSON.stringify(request) },
      options
    );
    return ModerationReportListResponseSchema.parse(raw);
  }

  // --- Phase 55 AI consent / retrieval (provisional local; live provider gated) ---

  async getAiConsentStatus(options?: RequestOptions): Promise<AiConsentStatusResponse> {
    const raw = await this.request<unknown>(`/v1/ai/consent`, { method: 'GET' }, options);
    return AiConsentStatusResponseSchema.parse(raw);
  }

  async acceptAiConsent(
    request: AcceptAiConsentRequest,
    options?: RequestOptions
  ): Promise<AiConsentStatusResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/consent/accept`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return AiConsentStatusResponseSchema.parse(raw);
  }

  async disableAi(
    request?: DisableAiRequest,
    options?: RequestOptions
  ): Promise<AiConsentStatusResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/consent/disable`,
      { method: 'POST', body: JSON.stringify(request ?? { purgeDerived: true }) },
      options
    );
    return AiConsentStatusResponseSchema.parse(raw);
  }

  async indexAiSource(
    request: AiIndexSourceRequest,
    options?: RequestOptions
  ): Promise<AiIndexResultResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/index`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return AiIndexResultResponseSchema.parse(raw);
  }

  async retrieveAiAnswer(
    request: AiRetrieveRequest,
    options?: RequestOptions
  ): Promise<AiRetrieveResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/retrieve`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return AiRetrieveResponseSchema.parse(raw);
  }

  async purgeAiDerived(options?: RequestOptions): Promise<AiPurgeResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/purge`,
      { method: 'POST', body: '{}' },
      options
    );
    return AiPurgeResponseSchema.parse(raw);
  }

  // --- Phase 56 Assistant + proposals ---

  async askAssistant(request: AiAskRequest, options?: RequestOptions): Promise<AiAskResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/assistant/ask`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return AiAskResponseSchema.parse(raw);
  }

  async listAssistantHistory(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<AiAssistantHistoryResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/assistant/history?workspaceId=${encodeURIComponent(workspaceId)}`,
      { method: 'GET' },
      options
    );
    return AiAssistantHistoryResponseSchema.parse(raw);
  }

  async deleteAssistantHistory(
    request: DeleteAiHistoryRequest,
    options?: RequestOptions
  ): Promise<DeleteAiHistoryResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/assistant/history?workspaceId=${encodeURIComponent(request.workspaceId)}${
        request.turnId ? `&turnId=${encodeURIComponent(request.turnId)}` : ''
      }`,
      { method: 'DELETE' },
      options
    );
    return DeleteAiHistoryResponseSchema.parse(raw);
  }

  async streamAssistantAsk(
    request: AiAskStreamRequest,
    callbacks: {
      onEvent: (event: AiStreamEvent) => void;
      onError?: (err: Error) => void;
    },
    options?: RequestOptions
  ): Promise<void> {
    const url = `${this.baseUrl}/v1/ai/assistant/stream`;
    const token = await this.resolveToken();
    const headers: Record<string, string> = {
      Accept: 'text/event-stream',
      'Content-Type': 'application/json',
      ...((options?.headers as Record<string, string>) || {}),
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await this.fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(request),
      signal: options?.signal,
    });

    if (!res.ok) {
      let message = `HTTP ${res.status}`;
      let errorCode = 'HTTP_ERROR';
      try {
        const body = (await res.json()) as { error?: { message?: string; code?: string } };
        if (body?.error?.message) message = body.error.message;
        if (body?.error?.code) errorCode = body.error.code;
      } catch {
        // ignore non-json
      }
      const err = new ApiClientError(message, {
        code: errorCode,
        statusCode: res.status,
      });
      callbacks.onError?.(err);
      throw err;
    }

    if (!res.body) {
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() ?? '';

        for (const block of blocks) {
          const trimmed = block.trim();
          if (!trimmed) continue;
          let dataText = '';
          for (const line of trimmed.split('\n')) {
            if (line.startsWith('data:')) {
              dataText = line.replace(/^data:\s*/, '').trim();
            }
          }
          if (dataText) {
            try {
              const parsed = JSON.parse(dataText);
              const event = AiStreamEventSchema.parse(parsed);
              callbacks.onEvent(event);
              if (event.type === 'error') {
                const err = new ApiClientError(event.error.message, {
                  code: event.error.code,
                  statusCode: 500,
                });
                callbacks.onError?.(err);
                throw err;
              }
            } catch (err) {
              if (err instanceof ApiClientError) throw err;
              // ignore malformed event
            }
          }
        }
      }
    } catch (err) {
      if (options?.signal?.aborted) return;
      const errorObj = err instanceof Error ? err : new Error(String(err));
      callbacks.onError?.(errorObj);
      throw errorObj;
    }
  }

  async saveAssistantDraft(request: SaveAiDraftRequest, options?: RequestOptions): Promise<void> {
    await this.request<unknown>(
      `/v1/ai/assistant/draft`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
  }

  async getAssistantDraft(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<AiAssistantDraftResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/assistant/draft?workspaceId=${encodeURIComponent(workspaceId)}`,
      { method: 'GET' },
      options
    );
    return AiAssistantDraftResponseSchema.parse(raw);
  }

  async clearAssistantDraft(request: ClearAiDraftRequest, options?: RequestOptions): Promise<void> {
    await this.request<unknown>(
      `/v1/ai/assistant/draft/clear`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
  }

  async checkAiSourceAccess(
    request: AiSourceAccessRequest,
    options?: RequestOptions
  ): Promise<AiSourceAccessResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/assistant/source-access`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return AiSourceAccessResponseSchema.parse(raw);
  }

  async createAiProposal(
    request: CreateAiProposalRequest,
    options?: RequestOptions
  ): Promise<AiProposalResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/proposals`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return AiProposalResponseSchema.parse(raw);
  }

  async confirmAiProposal(
    proposalId: string,
    request: ConfirmAiProposalRequest,
    options?: RequestOptions
  ): Promise<AiProposalResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/proposals/${proposalId}/confirm`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return AiProposalResponseSchema.parse(raw);
  }

  async cancelAiProposal(
    proposalId: string,
    options?: RequestOptions
  ): Promise<AiProposalResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/proposals/${proposalId}/cancel`,
      { method: 'POST', body: '{}' },
      options
    );
    return AiProposalResponseSchema.parse(raw);
  }

  async updateAiProposal(
    proposalId: string,
    request: UpdateAiProposalRequest,
    options?: RequestOptions
  ): Promise<AiProposalResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/proposals/${proposalId}`,
      { method: 'PATCH', body: JSON.stringify(request) },
      options
    );
    return AiProposalResponseSchema.parse(raw);
  }

  async batchConfirmAiProposals(
    request: BatchConfirmAiProposalsRequest,
    options?: RequestOptions
  ): Promise<BatchConfirmAiProposalsResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/proposals/batch-confirm`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return BatchConfirmAiProposalsResponseSchema.parse(raw);
  }

  async transcribeAudio(
    request: TranscribeAudioRequest,
    options?: RequestOptions
  ): Promise<TranscribeAudioResponse> {
    const raw = await this.request<unknown>(
      `/v1/ai/assistant/transcribe`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return TranscribeAudioResponseSchema.parse(raw);
  }

  // --- Phase 57 Billing (provisional local; production activation gated) ---

  async getBillingCatalog(options?: RequestOptions): Promise<BillingCatalogResponse> {
    const raw = await this.request<unknown>(`/v1/billing/catalog`, { method: 'GET' }, options);
    return BillingCatalogResponseSchema.parse(raw);
  }

  async getBillingEntitlement(options?: RequestOptions): Promise<BillingEntitlementResponse> {
    const raw = await this.request<unknown>(`/v1/billing/entitlement`, { method: 'GET' }, options);
    return BillingEntitlementResponseSchema.parse(raw);
  }

  async getBillingUsage(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<BillingUsageResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${workspaceId}/billing/usage`,
      { method: 'GET' },
      options
    );
    return BillingUsageResponseSchema.parse(raw);
  }

  async verifyBillingPurchase(
    request: VerifyPurchaseRequest,
    options?: RequestOptions
  ): Promise<VerifyPurchaseResponse> {
    const raw = await this.request<unknown>(
      `/v1/billing/purchases/verify`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return VerifyPurchaseResponseSchema.parse(raw);
  }

  async restoreBillingPurchases(
    request: RestorePurchasesRequest,
    options?: RequestOptions
  ): Promise<RestorePurchasesResponse> {
    const raw = await this.request<unknown>(
      `/v1/billing/purchases/restore`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return RestorePurchasesResponseSchema.parse(raw);
  }

  async ingestBillingEvent(
    request: BillingEventIngestRequest,
    options?: RequestOptions
  ): Promise<BillingEventIngestResponse> {
    const raw = await this.request<unknown>(
      `/v1/billing/events`,
      { method: 'POST', body: JSON.stringify(request) },
      options
    );
    return BillingEventIngestResponseSchema.parse(raw);
  }

  // --- Phase 82: Durable feedback, bug, and contact submissions ---

  async createFeedbackReport(
    workspaceId: string,
    request: CreateFeedbackReportRequest,
    options?: RequestOptions
  ): Promise<FeedbackReportResponse> {
    const validated = CreateFeedbackReportRequestSchema.parse(request);
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/feedback/reports`,
      { method: 'POST', body: JSON.stringify(validated) },
      options
    );
    return FeedbackReportResponseSchema.parse(raw);
  }

  async listFeedbackReports(
    workspaceId: string,
    options?: RequestOptions
  ): Promise<FeedbackReportListResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/feedback/reports`,
      { method: 'GET' },
      options
    );
    return FeedbackReportListResponseSchema.parse(raw);
  }

  async getFeedbackReport(
    workspaceId: string,
    reportId: string,
    options?: RequestOptions
  ): Promise<FeedbackReportResponse> {
    const raw = await this.request<unknown>(
      `/v1/workspaces/${encodeURIComponent(workspaceId)}/feedback/reports/${encodeURIComponent(reportId)}`,
      { method: 'GET' },
      options
    );
    return FeedbackReportResponseSchema.parse(raw);
  }

  // --- Phase 83: Developer feedback triage and operator contact ---

  async listFeedbackTriage(
    query?: FeedbackTriageQuery,
    options?: RequestOptions
  ): Promise<FeedbackTriageListResponse> {
    const params = new URLSearchParams();
    if (query?.page) params.set('page', String(query.page));
    if (query?.pageSize) params.set('pageSize', String(query.pageSize));
    if (query?.status) params.set('status', query.status);
    if (query?.category) params.set('category', query.category);
    if (query?.reportType) params.set('reportType', query.reportType);
    if (query?.priority) params.set('priority', query.priority);
    if (query?.search) params.set('search', query.search);
    if (query?.createdAfter) params.set('createdAfter', query.createdAfter);
    if (query?.createdBefore) params.set('createdBefore', query.createdBefore);

    const qs = params.toString();
    const path = qs ? `/v1/operator/feedback/reports?${qs}` : '/v1/operator/feedback/reports';
    const raw = await this.request<unknown>(path, { method: 'GET' }, options);
    return FeedbackTriageListResponseSchema.parse(raw);
  }

  async getFeedbackTriageReport(
    reportId: string,
    options?: RequestOptions
  ): Promise<FeedbackTriageResponse> {
    const raw = await this.request<unknown>(
      `/v1/operator/feedback/reports/${encodeURIComponent(reportId)}`,
      { method: 'GET' },
      options
    );
    return FeedbackTriageResponseSchema.parse(raw);
  }

  async updateFeedbackTriageReport(
    reportId: string,
    update: FeedbackReportUpdate,
    options?: RequestOptions
  ): Promise<FeedbackTriageResponse> {
    const validated = FeedbackReportUpdateSchema.parse(update);
    const raw = await this.request<unknown>(
      `/v1/operator/feedback/reports/${encodeURIComponent(reportId)}`,
      { method: 'PATCH', body: JSON.stringify(validated) },
      options
    );
    return FeedbackTriageResponseSchema.parse(raw);
  }

  async createFeedbackInternalNote(
    reportId: string,
    note: FeedbackInternalNoteCreate,
    options?: RequestOptions
  ): Promise<{ data: FeedbackInternalNote }> {
    const validated = FeedbackInternalNoteCreateSchema.parse(note);
    const raw = await this.request<{ data: FeedbackInternalNote }>(
      `/v1/operator/feedback/reports/${encodeURIComponent(reportId)}/notes`,
      { method: 'POST', body: JSON.stringify(validated) },
      options
    );
    return raw;
  }

  async listFeedbackInternalNotes(
    reportId: string,
    options?: RequestOptions
  ): Promise<FeedbackInternalNoteListResponse> {
    const raw = await this.request<unknown>(
      `/v1/operator/feedback/reports/${encodeURIComponent(reportId)}/notes`,
      { method: 'GET' },
      options
    );
    return FeedbackInternalNoteListResponseSchema.parse(raw);
  }

  async listFeedbackTriageAudit(
    reportId: string,
    options?: RequestOptions
  ): Promise<FeedbackTriageAuditListResponse> {
    const raw = await this.request<unknown>(
      `/v1/operator/feedback/reports/${encodeURIComponent(reportId)}/audit`,
      { method: 'GET' },
      options
    );
    return FeedbackTriageAuditListResponseSchema.parse(raw);
  }

  async purgeExpiredFeedback(
    request?: FeedbackRetentionPurgeRequest,
    options?: RequestOptions
  ): Promise<FeedbackRetentionPurgeResponse> {
    const validated = FeedbackRetentionPurgeRequestSchema.parse(request || {});
    const raw = await this.request<unknown>(
      '/v1/operator/feedback/retention/purge',
      { method: 'POST', body: JSON.stringify(validated) },
      options
    );
    return FeedbackRetentionPurgeResponseSchema.parse(raw);
  }

  // --- Legacy Phase 01 compatibility ---

  async getLegacyHealth(): Promise<HealthResponse> {
    const response = await this.fetch(`${this.baseUrl}/health`);
    if (!response.ok) {
      throw new Error(`Health check failed with status: ${response.status}`);
    }
    const json = await response.json();
    return HealthResponseSchema.parse(json);
  }

  async getSmoke(): Promise<SmokeResponse> {
    const response = await this.fetch(`${this.baseUrl}/api/v1/smoke`);
    if (!response.ok) {
      throw new Error(`Smoke check failed with status: ${response.status}`);
    }
    const json = await response.json();
    return SmokeResponseSchema.parse(json);
  }
}

export function createApiClient(options: ApiClientOptions): DaynoriApiClient {
  return new DaynoriApiClient(options);
}
