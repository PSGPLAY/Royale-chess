import type { ThemeCatalogItem } from '../components/3d/themes/types'

/**
 * Royal Chess API Client
 * Connects the React frontend to the Django REST & Channels backend.
 */

const RENDER_API_URL = 'https://royale-chess.onrender.com'
const RENDER_WS_URL = 'wss://royale-chess.onrender.com'
export const AUTH_PROFILE_STORAGE_KEY = 'royal_chess_auth_profile'
const MATCH_TOKEN_PREFIX = 'royal_chess_match_token:'

export class ApiError extends Error {
  readonly status: number
  readonly retryAfterMs: number

  constructor(message: string, status: number, retryAfterMs = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.retryAfterMs = retryAfterMs
  }
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '')
}

function joinBaseUrl(baseUrl: string, path: string): string {
  return `${normalizeBaseUrl(baseUrl)}/${path.replace(/^\/+/, '')}`
}

function productionBaseUrl(url: string, protocol: 'https:' | 'wss:', fallback: string): string {
  try {
    const parsedUrl = new URL(url)
    if (['localhost', '127.0.0.1', '0.0.0.0', '[::1]'].includes(parsedUrl.hostname)) {
      return fallback
    }
    parsedUrl.protocol = protocol
    return normalizeBaseUrl(parsedUrl.toString())
  } catch {
    return fallback
  }
}

export function getApiBaseUrl(): string {
  const configuredUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL
  if (configuredUrl) {
    return import.meta.env.PROD
      ? productionBaseUrl(configuredUrl, 'https:', RENDER_API_URL)
      : normalizeBaseUrl(configuredUrl)
  }
  // Let localhost frontend development use the deployed backend by default.
  if (import.meta.env.PROD || import.meta.env.DEV) return RENDER_API_URL
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:'
    const host = window.location.hostname || 'localhost'
    return `${protocol}//${host}:8000`
  }
  return 'http://localhost:8000'
}

export function getWsBaseUrl(): string {
  const configuredUrl = import.meta.env.VITE_WS_URL || import.meta.env.VITE_WS_BASE_URL
  if (configuredUrl) {
    return import.meta.env.PROD
      ? productionBaseUrl(configuredUrl, 'wss:', RENDER_WS_URL)
      : normalizeBaseUrl(configuredUrl)
  }
  const apiUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL
  if (apiUrl) {
    try {
      const url = new URL(getApiBaseUrl())
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
      return normalizeBaseUrl(url.toString())
    } catch {
      return RENDER_WS_URL
    }
  }
  if (import.meta.env.PROD || import.meta.env.DEV) return RENDER_WS_URL
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.hostname || 'localhost'
    return `${protocol}//${host}:8000`
  }
  return 'ws://localhost:8000'
}

export interface UserProfileData {
  id: number
  username: string
  nickname: string
  avatar: string
  equipped_theme_id: string
  persistent_coins: number
  rating_elo: number
  normal_rating: number
  royale_rating: number
  normal_global_rank?: number
  royale_global_rank?: number
  global_rank?: number
  total_matches: number
  wins: number
  losses: number
  draws: number
  win_rate: number
  created_at: string
}

export interface PlayerSearchResult {
  id: number
  username: string
  nickname: string
  avatar: string
  rating_elo: number
  normal_rating: number
  royale_rating: number
  wins: number
  losses: number
  total_matches: number
  win_rate: number
}

export interface FriendRequestData {
  id: number
  sender_id: number
  sender_username: string
  sender_nickname: string
  sender_rating: number
  sender_avatar: string
  receiver_id: number
  receiver_username: string
  receiver_nickname: string
  receiver_rating: number
  receiver_avatar: string
  status: 'pending' | 'accepted' | 'rejected'
  created_at: string
  updated_at: string
}

export interface FriendsListResponse {
  friends: UserProfileData[]
  received_requests: FriendRequestData[]
  sent_requests: FriendRequestData[]
}

export interface MatchData {
  id: string
  mode: string
  white_theme_id: string
  black_theme_id: string
  status: 'waiting' | 'active' | 'completed' | 'abandoned'
  white_player: number | null
  black_player: number | null
  white_guest_name: string
  black_guest_name: string
  white_username: string
  black_username: string
  white_avatar?: string
  black_avatar?: string
  fen: string
  turn: 'w' | 'b'
  move_count: number
  white_coins: number
  black_coins: number
  white_time_remaining_ms: number
  black_time_remaining_ms: number
  white_shop_slots: string[]
  black_shop_slots: string[]
  winner: 'w' | 'b' | 'draw' | null
  end_reason: string | null
  white_trophy_delta?: number
  black_trophy_delta?: number
  created_at: string
  updated_at: string
  moves: Array<{
    id: number
    move_number: number
    player: 'w' | 'b'
    action_type: string
    piece_type: string
    from_square: string
    to_square: string
    description: string
    san: string
    fen_after: string
    shop_snapshot?: {
      white_coins?: number
      black_coins?: number
      white_shop_slots?: string[]
      black_shop_slots?: string[]
    }
    created_at: string
  }>
}

export interface MatchmakeResult {
  status: 'waiting' | 'connected'
  role: 'w' | 'b'
  match: MatchData
  message: string
  seat_token: string
}

class ApiClient {
  private friendsCache: { token: string | null; data: FriendsListResponse; expires: number } | null = null
  private friendsRequest: { token: string | null; promise: Promise<FriendsListResponse> } | null = null
  private friendsBackoff: { token: string | null; until: number; delay: number } | null = null

  private getToken(): string | null {
    return localStorage.getItem('royal_chess_auth_token')
  }

  private getMatchToken(matchId: string): string | null {
    return localStorage.getItem(`${MATCH_TOKEN_PREFIX}${matchId}`)
  }

  saveMatchToken(matchId: string, token: string): void {
    localStorage.setItem(`${MATCH_TOKEN_PREFIX}${matchId}`, token)
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken()
    // Public auth endpoints must not receive a previously stored token. A stale
    // token (for example, one issued before the Render database was reset)
    // makes DRF reject the request before the login/register view runs.
    const isPublicAuthRequest = /^\/api\/auth\/(login|register)\//.test(endpoint)
    const headers: Record<string, string> = {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers as Record<string, string> || {}),
    }

    if (token && !isPublicAuthRequest) {
      headers['Authorization'] = `Token ${token}`
    }

    const matchId = endpoint.match(/^\/api\/matches\/([^/]+)\//)?.[1]
    const matchToken = matchId ? this.getMatchToken(matchId) : null
    if (matchToken) headers['Authorization'] = `Match ${matchToken}`

    const response = await fetch(joinBaseUrl(getApiBaseUrl(), endpoint), {
      ...options,
      headers,
    })

    if (response.status === 429) {
      const retryAfter = response.headers.get('Retry-After')
      const seconds = retryAfter ? Number(retryAfter) : NaN
      const delay = Number.isFinite(seconds) ? seconds * 1000 : retryAfter ? Date.parse(retryAfter) - Date.now() : 0
      throw new ApiError('The service is temporarily limiting requests. Please try again later.', 429, Math.max(0, delay || 0))
    }

    const data = await response.json().catch(() => ({}))

    if (!response.ok) {
      const errMsg =
        data.error ||
        data.message ||
        (typeof data === 'object' ? Object.values(data).flat().join(' ') : null) ||
        `Request failed with status ${response.status}`
      throw new ApiError(errMsg, response.status)
    }

    return data as T
  }

  // ── Authentication ────────────────────────────────────────────────────────

  async register(username: string, email: string, password: string): Promise<{ token: string; user: UserProfileData }> {
    return this.request<{ token: string; user: UserProfileData }>('/api/auth/register/', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    })
  }

  async login(usernameOrEmail: string, password: string): Promise<{ token: string; user: UserProfileData; message: string }> {
    return this.request<{ token: string; user: UserProfileData; message: string }>('/api/auth/login/', {
      method: 'POST',
      body: JSON.stringify({ username: usernameOrEmail, password }),
    })
  }

  async logout(): Promise<{ message: string }> {
    return this.request<{ message: string }>('/api/auth/logout/', {
      method: 'POST',
    })
  }

  async getProfile(): Promise<UserProfileData> {
    return this.request<UserProfileData>('/api/auth/profile/')
  }

  async getThemeCatalog(): Promise<ThemeCatalogItem[]> {
    return this.request<ThemeCatalogItem[]>('/api/auth/themes/')
  }

  async getPublicProfile(username: string): Promise<UserProfileData> {
    return this.request<UserProfileData>(`/api/auth/players/${encodeURIComponent(username)}/`)
  }

  async updateProfile(updates: { nickname?: string; avatar?: string; equipped_theme_id?: string }): Promise<UserProfileData> {
    return this.request<UserProfileData>('/api/auth/profile/', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    })
  }

  async deleteAccount(): Promise<{ message: string }> {
    return this.request<{ message: string }>('/api/auth/profile/', {
      method: 'DELETE',
    })
  }

  async getLeaderboard(limit = 20, mode: 'normal' | 'royale' = 'normal'): Promise<UserProfileData[]> {
    return this.request<UserProfileData[]>(`/api/auth/leaderboard/?limit=${limit}&mode=${mode}&mode=${mode}`)
  }

  async getThemes(): Promise<import('../components/3d/themes/types').ThemeCatalogItem[]> {
    return this.request<import('../components/3d/themes/types').ThemeCatalogItem[]>('/api/auth/themes/')
  }

  async purchaseTheme(themeId: string): Promise<{ message: string; theme_id: string; owned: boolean; persistent_coins: number }> {
    return this.request('/api/auth/themes/purchase/', {
      method: 'POST',
      body: JSON.stringify({ theme_id: themeId }),
    })
  }

  async getMatchHistory(): Promise<MatchData[]> {
    return this.request<MatchData[]>('/api/matches/history/')
  }

  async searchPlayers(query: string): Promise<PlayerSearchResult[]> {
    return this.request<PlayerSearchResult[]>(`/api/auth/search/?q=${encodeURIComponent(query)}`)
  }

  async getFriends(): Promise<FriendsListResponse> {
    const token = this.getToken()
    const now = Date.now()
    if (this.friendsCache?.token === token && this.friendsCache.expires > now) return this.friendsCache.data
    if (this.friendsRequest?.token === token) return this.friendsRequest.promise
    if (this.friendsBackoff?.token === token && this.friendsBackoff.until > now) {
      throw new ApiError('Friend updates are temporarily paused. Please try again later.', 429)
    }

    const promise = this.request<FriendsListResponse>('/api/auth/friends/')
      .then((data) => {
        if (this.getToken() === token) {
          this.friendsCache = { token, data, expires: Date.now() + 30000 }
          this.friendsBackoff = null
        }
        return data
      })
      .catch((error: unknown) => {
        // Browsers also report edge-generated CORS failures as network errors.
        if (this.getToken() === token && (error instanceof TypeError || (error instanceof ApiError && (error.status === 429 || error.status >= 500)))) {
          const baseDelay = this.friendsBackoff?.token === token ? Math.min(this.friendsBackoff.delay * 2, 300000) : 30000
          const delay = Math.max(baseDelay, error instanceof ApiError ? error.retryAfterMs : 0)
          this.friendsBackoff = { token, delay, until: Date.now() + delay }
        }
        throw error
      })
      .finally(() => {
        if (this.friendsRequest?.promise === promise) this.friendsRequest = null
      })
    this.friendsRequest = { token, promise }
    return promise
  }

  private invalidateFriends(): void {
    this.friendsCache = null
  }

  async sendFriendRequest(username: string): Promise<{ message: string; status: string; request?: FriendRequestData }> {
    const result = await this.request<{ message: string; status: string; request?: FriendRequestData }>('/api/auth/friends/request/', {
      method: 'POST',
      body: JSON.stringify({ username }),
    })
    this.invalidateFriends()
    return result
  }

  async respondFriendRequest(requestId: number, action: 'accept' | 'reject'): Promise<{ message: string; status: string }> {
    const result = await this.request<{ message: string; status: string }>(`/api/auth/friends/${requestId}/respond/`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    })
    this.invalidateFriends()
    return result
  }

  async getFriendshipStatus(username: string): Promise<{ status: 'none' | 'friends' | 'pending_sent' | 'pending_received' | 'self'; request_id?: number }> {
    return this.request<{ status: 'none' | 'friends' | 'pending_sent' | 'pending_received' | 'self'; request_id?: number }>(`/api/auth/friends/status/${encodeURIComponent(username)}/`)
  }

  // ── Matchmaking & Matches ─────────────────────────────────────────────────

  async matchmake(mode = 'royale', guestName = ''): Promise<MatchmakeResult> {
    return this.request<MatchmakeResult>('/api/matches/matchmake/', {
      method: 'POST',
      body: JSON.stringify({ mode, guest_name: guestName }),
    })
  }

  async cancelMatchmaking(matchId: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/api/matches/${matchId}/cancel/`, {
      method: 'POST',
    })
  }

  async getMatch(matchId: string): Promise<MatchData> {
    return this.request<MatchData>(`/api/matches/${matchId}/`)
  }

  async checkMatchClock(matchId: string): Promise<MatchData> {
    return this.request<MatchData>(`/api/matches/${matchId}/clock/`, { method: 'POST' })
  }

  async submitMove(matchId: string, from: string, to: string, promotion = 'q'): Promise<{ match: MatchData }> {
    return this.request<{ match: MatchData }>(`/api/matches/${matchId}/move/`, {
      method: 'POST',
      body: JSON.stringify({ from, to, promotion }),
    })
  }

  async deployPiece(matchId: string, player: 'w' | 'b', pieceType: string, square: string): Promise<{ match: MatchData }> {
    return this.request<{ match: MatchData }>(`/api/matches/${matchId}/deploy/`, {
      method: 'POST',
      body: JSON.stringify({ player, piece_type: pieceType, square }),
    })
  }

  async rerollShop(matchId: string, player: 'w' | 'b'): Promise<{ match: MatchData }> {
    return this.request<{ match: MatchData }>(`/api/matches/${matchId}/reroll/`, {
      method: 'POST',
      body: JSON.stringify({ player }),
    })
  }

  async resignMatch(matchId: string, player: 'w' | 'b'): Promise<{ match: MatchData }> {
    return this.request<{ match: MatchData }>(`/api/matches/${matchId}/resign/`, {
      method: 'POST',
      body: JSON.stringify({ player }),
    })
  }

  createWebSocket(matchId: string): WebSocket {
    const token = this.getMatchToken(matchId)
    return new WebSocket(joinBaseUrl(getWsBaseUrl(), `/ws/match/${matchId}/`), token ? ['royal-chess-match', token] : undefined)
  }
}

export const api = new ApiClient()

