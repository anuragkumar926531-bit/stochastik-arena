# Stochastik Arena

A single-file web app for live Bitcoin prediction and paper options trading. It tests probability models against the real market, and against market prices, with statistics that are meant to tell you honestly when there is **no** edge.

**Live demo:** `https://anuragkumar926531-bit.github.io/stochastik-arena/ (live once index.html is uploaded and Pages is on)`

> Paper trading only. Nothing here is investment advice, and no real orders are sent anywhere.

## What it does

| Tab | Purpose |
|---|---|
| **Arena** | Forecast whether BTC ends above a strike. Your forecast is scored against an ensemble of 11 models (Brier score, log loss, calibration, Diebold–Mariano tests). |
| **Option Desk** | Live Deribit option chain. Each trade's expected value is computed under the model ensemble (ℙ) against Deribit's real bid/ask (ℚ). A trade is shown only if its lower confidence bound is positive after a selection-bias correction. |
| **Research** | Long-history tests using BTC daily data since 2019 and Deribit DVOL since 2021: the variance risk premium, model forecasts against implied vol, and a short-variance strategy with deflated Sharpe ratio. |
| **Models** | Derivations and references for everything above. |

## Models in the ensemble

Sample σ + CLT · EWMA (RiskMetrics) · GARCH(1,1) by maximum likelihood · Merton jump mixture · two-state regime Markov chain · bootstrap · HAR-ridge realised volatility · Heston SV (method of moments, Gil-Pelaez inversion) · Fokker–Planck with a liquidity potential · fractional Gaussian noise (Hurst exponent by DFA) · Hawkes–Clark trade-arrival model.

Ensemble weights are exp(−log score), with each model's score taken from a walk-forward backtest in which it is refitted on past data only.

## Statistical safeguards (v5)

1. **No circular pricing.** EV = E_ℙ[payoff] − (Deribit ask + fee). The models only estimate ℙ, and the price always comes from the market. Deribit IV is never fed into the ensemble.
2. **Standard error of EV.** By the law of total variance: between-model variance Σ wᵢ(Eᵢ − Ē)², plus the estimation error of σ̂. The second term uses the delta method on log σ̂, with a Newey–West long-run variance of r².
3. **Selection bias.** Scanning N trades, a trade must satisfy EV − z*·SE > 0 with z* = Φ⁻¹(1 − α/N) (Bonferroni, α = 5%).
4. **Tail risk.** Each trade shows ES97.5 under the worst-weighted model, ES97.5 after a static delta hedge, and the P&L under ±10% and ±30% gaps.
5. **Horizon-appropriate data.** Expiries longer than 4 h are fitted on 1000 hourly bars instead of minutes.
6. **Long-history evidence.** VRP t-statistic with HAC errors, QLIKE loss with Diebold–Mariano tests, and the probabilistic and deflated Sharpe ratio (Bailey & López de Prado, 2014).

On real Deribit quotes, most expiries show **NO TRADE · edge not significant**. That is the expected result in a competitive market.

## Run it

- **Online:** open the GitHub Pages link above.
- **Locally:** download `index.html` and open it in a browser.

Live mode reads public market data only: Binance, with Coinbase and Kraken as fallbacks, and Deribit's public API. It needs no account and no API key.

## Tests

```bash
npm install
npm test
```

`tests/test.js` loads the page in jsdom with mocked Binance and Deribit responses. It then exercises the arena, the option desk (real-quote mode and simulated mode, plus a short trade) and the Research tab, and fails on any JavaScript error.

## Known limitations

- Historical Deribit option quotes are not freely available. The Research tab therefore tests the market-wide variance premium with DVOL, not the desk's individual trades.
- Paper fills happen at the displayed bid/ask. Positions are settled on Binance spot, whereas Deribit settles on a 30-minute index TWAP.
- There is no execution layer, and none will be added: API keys cannot be kept safely in a client-side page.

## How this was built

<!-- Fill this in honestly. Interviewers will ask. -->
- **Idea, scope and testing:** Anurag Kumar (B.Sc. Mathematics, Goethe-Universität Frankfurt)
- **Implementation:** written with Claude (Anthropic) as an AI pair programmer
- **Derivations I have worked through myself:** _(list them as you finish them, e.g. GARCH stationarity, delta method for SE(log σ̂), Bonferroni bound)_

## License

MIT, see [LICENSE](LICENSE).
