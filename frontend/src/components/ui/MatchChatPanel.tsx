import type { FC, FormEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import { MessageSquare, Send, X } from 'lucide-react'
import { useMultiplayerStore, multiplayerStore } from '../../state/multiplayerStore'
import { useGameStore } from '../../state/gameStore'
import { audioEngine } from '../../audio/audioEngine'

const QUICK_REPLIES = [
  'Good luck!',
  'Nice move!',
  'Well played',
  'Close game!',
]

export const MatchChatPanel: FC = () => {
  const { isChatOpen, chatMessages, isOnlineMatch, activeMatch } = useMultiplayerStore()
  const { turn } = useGameStore()
  const [draft, setDraft] = useState('')
  const [sendError, setSendError] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isChatOpen && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [chatMessages.length, isChatOpen])

  useEffect(() => {
    if (isChatOpen) {
      inputRef.current?.focus()
    }
  }, [isChatOpen])

  if (!isChatOpen) return null

  const formatTime = (ts: number) =>
    new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  const handleSend = (text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return

    const ok = multiplayerStore.sendChatMessage(trimmed, turn)
    if (!ok) {
      setSendError('Connecting to live match chat... Please try again.')
      return
    }
    audioEngine.playButtonClick()
    setSendError(null)
    setDraft('')
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    handleSend(draft)
  }

  return (
    <div className="history-panel-overlay" onClick={() => multiplayerStore.setChatOpen(false)}>
      <div className="history-panel-drawer chat-panel-drawer" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="history-header">
          <div className="history-title-group">
            <MessageSquare size={18} className="history-icon" />
            <h3 className="history-title">Match Chat</h3>
            <span className={`chat-mode-badge ${isOnlineMatch ? 'live' : 'local'}`}>
              {isOnlineMatch ? 'LIVE' : 'LOCAL'}
            </span>
          </div>
          <button
            className="history-close-btn"
            onClick={() => multiplayerStore.setChatOpen(false)}
            title="Close Match Chat"
          >
            <X size={18} />
          </button>
        </div>

        {/* Subtitle */}
        <div className="chat-sub-banner">
          {isOnlineMatch ? (
            <span>
              Chatting with{' '}
              <strong>
                {activeMatch?.white_username || 'Blue'} vs {activeMatch?.black_username || 'Red'}
              </strong>
            </span>
          ) : (
            <span>Local match — messages stay on this device.</span>
          )}
        </div>

        {/* Message List */}
        <div className="chat-messages-list" ref={listRef}>
          {chatMessages.length === 0 ? (
            <div className="history-empty-state">
              <MessageSquare size={36} className="empty-icon" />
              <p className="empty-title">No Messages Yet</p>
              <p className="empty-desc">
                {isOnlineMatch
                  ? 'Say hello or send a quick message to your opponent!'
                  : 'Send a quick note or start an online match to chat with opponents.'}
              </p>
            </div>
          ) : (
            chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`chat-bubble-row ${msg.isMine ? 'mine' : 'theirs'}`}
              >
                <div className={`chat-bubble ${msg.senderRole === 'w' ? 'role-blue' : 'role-red'} ${msg.isMine ? 'bubble-mine' : 'bubble-theirs'}`}>
                  <div className="chat-bubble-meta">
                    <span className={`chat-sender-name ${msg.senderRole === 'w' ? 'sender-blue' : 'sender-red'}`}>
                      {msg.sender}
                    </span>
                    <span className="chat-msg-time">{formatTime(msg.timestamp)}</span>
                  </div>
                  <p className="chat-msg-text">{msg.text}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Quick Replies */}
        <div className="chat-quick-bar">
          {QUICK_REPLIES.map((preset) => (
            <button
              key={preset}
              type="button"
              className="chat-quick-chip"
              onClick={() => handleSend(preset)}
            >
              {preset}
            </button>
          ))}
        </div>

        {sendError && <div className="chat-error-note">{sendError}</div>}

        {/* Composer */}
        <form className="chat-composer-form" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type="text"
            className="chat-composer-input"
            value={draft}
            maxLength={500}
            onChange={(e) => {
              setDraft(e.target.value)
              if (sendError) setSendError(null)
            }}
            placeholder="Type a message..."
            aria-label="Chat message"
          />
          <button
            type="submit"
            className="chat-send-btn"
            disabled={!draft.trim()}
            title="Send message"
          >
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>
  )
}
