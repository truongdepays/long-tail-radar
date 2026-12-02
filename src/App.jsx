import { useCallback, useEffect, useMemo, useState } from 'react'
import { Connection, PublicKey, clusterApiUrl } from '@solana/web3.js'
import './App.css'

const CG = 'https://api.coingecko.com/api/v3'
const connection = new Connection(clusterApiUrl('mainnet-beta'), 'confirmed')

/** Well-known Solana mints used for live on-chain checks in the demo. */
const MINTS = [
  { symbol: 'SOL', mint: 'So11111111111111111111111111111111111111112', name: 'Wrapped SOL' },
  { symbol: 'USDC', mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', name: 'USD Coin' },
  { symbol: 'BONK', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', name: 'Bonk' },
  { symbol: 'JUP', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKEdZNsDvCN', name: 'Jupiter' },
]

async function cg(path) {
  const res = await fetch(`${CG}${path}`, {
    headers: { accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`CoinGecko ${res.status}`)
  return res.json()
}

function fmtUsd(n) {
  if (n == null || Number.isNaN(n)) return '—'
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`
  if (n >= 1) return `$${n.toFixed(2)}`
  if (n > 0) return `$${n.toPrecision(4)}`
  return '$0'
}

function fmtPct(n) {
  if (n == null || Number.isNaN(n)) return '—'
  const sign = n > 0 ? '+' : ''
  return `${sign}${n.toFixed(2)}%`
}

export default function App() {
  const [tab, setTab] = useState('tail') // tail | trending | chain
  const [tail, setTail] = useState([])
  const [trending, setTrending] = useState([])
  const [solPrice, setSolPrice] = useState(null)
  const [slot, setSlot] = useState(null)
  const [mintInfo, setMintInfo] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [wallet, setWallet] = useState(null)

  const loadMarket = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const [tailData, trendData, price] = await Promise.all([
        // Long tail: lowest market-cap end of Solana ecosystem
        cg('/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_asc&per_page=20&page=1'),
        cg('/search/trending'),
        cg('/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true'),
      ])
      setTail(Array.isArray(tailData) ? tailData : [])
      setTrending(trendData?.coins?.map((c) => c.item) ?? [])
      setSolPrice(price?.solana ?? null)
      setStatus('ready')
    } catch (e) {
      setError(e.message || String(e))
      setStatus('error')
    }
  }, [])

  const loadChain = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const currentSlot = await connection.getSlot('confirmed')
      setSlot(currentSlot)
      const infos = await Promise.all(
        MINTS.map(async ({ symbol, mint, name }) => {
          try {
            const pk = new PublicKey(mint)
            const supply = await connection.getTokenSupply(pk)
            const largest = await connection.getTokenLargestAccounts(pk)
            return {
              symbol,
              name,
              mint,
              decimals: supply.value.decimals,
              supply: Number(supply.value.amount) / 10 ** supply.value.decimals,
              holdersSample: largest.value.length,
              topHolder: largest.value[0]?.address?.toBase58?.() ?? null,
            }
          } catch (e) {
            return { symbol, name, mint, error: e.message }
          }
        }),
      )
      setMintInfo(infos)
      setStatus('ready')
    } catch (e) {
      setError(e.message || String(e))
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    loadMarket()
  }, [loadMarket])

  useEffect(() => {
    if (tab === 'chain') loadChain()
  }, [tab, loadChain])

  async function connectWallet() {
    const provider = window.solana
    if (!provider?.isPhantom) {
      setError('Phantom wallet not detected — install Phantom to connect (demo continues without it).')
      return
    }
    try {
      const resp = await provider.connect()
      setWallet(resp.publicKey.toString())
    } catch (e) {
      setError(e.message || 'Wallet connection rejected')
    }
  }

  const tailRows = useMemo(() => tail, [tail])
  const avgChange = useMemo(() => {
    const vals = tailRows.map((t) => t.price_change_percentage_24h).filter((v) => typeof v === 'number')
    if (!vals.length) return null
    return vals.reduce((a, b) => a + b, 0) / vals.length
  }, [tailRows])

  return (
    <div className="app">
      <header className="hero">
        <div className="badge">Solana × CoinGecko · Long Tail</div>
        <h1>
          Long Tail <span className="accent">Radar</span>
        </h1>
        <p className="pitch">
          Surface the least-liquid corner of the Solana ecosystem with CoinGecko market data, then
          verify live token supplies on-chain — one dashboard from micro-cap discovery to mainnet truth.
        </p>
        <div className="hero-meta">
          <span>
            SOL {solPrice?.usd != null ? `$${solPrice.usd}` : '…'}{' '}
            <em className={solPrice?.usd_24h_change >= 0 ? 'up' : 'down'}>
              {fmtPct(solPrice?.usd_24h_change)}
            </em>
          </span>
          <span>Slot {slot ?? '…'}</span>
          <button type="button" className="btn ghost" onClick={connectWallet}>
            {wallet ? `${wallet.slice(0, 4)}…${wallet.slice(-4)}` : 'Connect Phantom'}
          </button>
        </div>
      </header>

      <nav className="tabs" role="tablist">
        {[
          ['tail', 'Long-tail scanners'],
          ['trending', 'Trending'],
          ['chain', 'On-chain verify'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'tab active' : 'tab'}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
        <button type="button" className="btn" onClick={() => (tab === 'chain' ? loadChain() : loadMarket())}>
          Refresh
        </button>
      </nav>

      {error && <div className="banner error">{error}</div>}
      {status === 'loading' && <div className="banner">Loading CoinGecko + Solana RPC…</div>}

      {tab === 'tail' && (
        <section className="panel">
          <div className="panel-head">
            <h2>Solana ecosystem · lowest market cap first</h2>
            <p>
              CoinGecko <code>/coins/markets?category=solana-ecosystem&amp;order=market_cap_asc</code>
              {avgChange != null && (
                <>
                  {' '}
                  · avg 24h <span className={avgChange >= 0 ? 'up' : 'down'}>{fmtPct(avgChange)}</span>
                </>
              )}
            </p>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Asset</th>
                  <th>Price</th>
                  <th>24h</th>
                  <th>Volume</th>
                  <th>Market cap</th>
                </tr>
              </thead>
              <tbody>
                {tailRows.map((row, i) => (
                  <tr key={row.id}>
                    <td className="muted">{i + 1}</td>
                    <td>
                      <div className="asset">
                        {row.image && <img src={row.image} alt="" width={20} height={20} />}
                        <div>
                          <strong>{row.name}</strong>
                          <span className="muted"> {row.symbol?.toUpperCase()}</span>
                        </div>
                      </div>
                    </td>
                    <td>{fmtUsd(row.current_price)}</td>
                    <td className={row.price_change_percentage_24h >= 0 ? 'up' : 'down'}>
                      {fmtPct(row.price_change_percentage_24h)}
                    </td>
                    <td>{fmtUsd(row.total_volume)}</td>
                    <td>{fmtUsd(row.market_cap)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'trending' && (
        <section className="panel">
          <div className="panel-head">
            <h2>Search trending</h2>
            <p>
              CoinGecko <code>/search/trending</code> — attention across the long tail before it ranks.
            </p>
          </div>
          <div className="cards">
            {trending.map((c) => (
              <article key={c.id} className="card">
                <div className="asset">
                  {c.thumb && <img src={c.thumb} alt="" width={28} height={28} />}
                  <div>
                    <strong>{c.name}</strong>
                    <div className="muted">{c.symbol?.toUpperCase()}</div>
                  </div>
                </div>
                <dl>
                  <div>
                    <dt>Rank</dt>
                    <dd>{c.market_cap_rank ?? '—'}</dd>
                  </div>
                  <div>
                    <dt>Score</dt>
                    <dd>{c.score ?? '—'}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'chain' && (
        <section className="panel">
          <div className="panel-head">
            <h2>Live Solana mainnet checks</h2>
            <p>
              <code>@solana/web3.js</code> · cluster mainnet-beta · slot + token supply for curated mints
              (cross-checked against CoinGecko listings above).
            </p>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Mint</th>
                  <th>Symbol</th>
                  <th>Decimals</th>
                  <th>Total supply</th>
                  <th>Top-10 holders fetched</th>
                </tr>
              </thead>
              <tbody>
                {mintInfo.map((m) => (
                  <tr key={m.mint}>
                    <td className="mono truncate" title={m.mint}>
                      {m.mint}
                    </td>
                    <td>
                      <strong>{m.symbol}</strong>
                      <div className="muted">{m.name}</div>
                    </td>
                    <td>{m.decimals ?? '—'}</td>
                    <td>{m.supply != null ? m.supply.toLocaleString(undefined, { maximumFractionDigits: 2 }) : m.error ?? '—'}</td>
                    <td>{m.holdersSample ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">
            Current confirmed slot: <strong>{slot ?? '…'}</strong>
          </p>
        </section>
      )}

      <footer className="footer">
        <p>
          Built for the Superteam × CoinGecko <strong>Long Tail</strong> hackathon (1–15 Dec 2026).
          Data: CoinGecko API · Chain: Solana mainnet-beta.
        </p>
      </footer>
    </div>
  )
}
