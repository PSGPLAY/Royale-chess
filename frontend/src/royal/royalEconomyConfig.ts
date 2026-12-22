import type { PieceType } from '../types/chess'

export interface ShopItemConfig {
  type: PieceType
  name: string
  title: string
  cost: number
  icon: string
  color: string
  description: string
}

export interface RoyalEconomyConfig {
  initialCurrency: number
  maxCurrency: number
  rewardPerMove: number
  rewardPerCapture: {
    p: number
    n: number
    b: number
    r: number
    q: number
    k: number
  }
  shopItems: ShopItemConfig[]
}

/**
 * Royal Mode Economy Config:
 * Starts with 4 coins and King only.
 * Non-captures earn 1 coin; captures use the configured bounty.
 * Prices and bounties mirror the server for local games.
 */
export const DEFAULT_ROYAL_CONFIG: RoyalEconomyConfig = {
  initialCurrency: 4, // 4 coins starting capital
  maxCurrency: 30, // Generous ceiling so players can accumulate coins freely
  rewardPerMove: 1, // +1 coin on a legal move that does not capture
  rewardPerCapture: {
    p: 1,
    n: 2,
    b: 2,
    r: 3,
    q: 5,
    k: 0,
  },
  shopItems: [
    {
      type: 'p',
      name: 'Crewman',
      title: 'Pawn (1 Coin)',
      cost: 1,
      icon: '⚓',
      color: '#1d63ea',
      description: 'Stout frontline sailor with steady advance',
    },
    {
      type: 'n',
      name: 'Guardian',
      title: 'Knight (4 Coins)',
      cost: 4,
      icon: '🐴',
      color: '#2563eb',
      description: 'Leaping armored war steed',
    },
    {
      type: 'b',
      name: 'Navigator',
      title: 'Bishop (4 Coins)',
      cost: 4,
      icon: '🔭',
      color: '#059669',
      description: 'Diagonal sea surveyor with long-range sight',
    },
    {
      type: 'r',
      name: 'Citadel',
      title: 'Rook (5 Coins)',
      cost: 5,
      icon: '🏰',
      color: '#d97706',
      description: 'Heavy coastal fortress with broad artillery',
    },
    {
      type: 'q',
      name: 'Sovereign',
      title: 'Queen (8 Coins)',
      cost: 8,
      icon: '👑',
      color: '#7c3aed',
      description: 'Supreme commanding queen with omnidirectional sight',
    },
  ],
}
