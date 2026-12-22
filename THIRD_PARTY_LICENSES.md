# Third-Party Licenses and Asset Notices

Sakura Atelier — Collision & Momentum Studio is released under the MIT License (see [`LICENSE`](LICENSE)). Below are the third-party software packages declared in `package.json` and the licensing terms for bundled assets.

## Direct Runtime Dependencies

| Package | Version Range | License | Role |
| --- | --- | --- | --- |
| `react` | `^18.3.1` | MIT License | Component UI framework |
| `react-dom` | `^18.3.1` | MIT License | DOM renderer for React |

## Development, Build, and Test Tooling

| Package | Version Range | License | Role |
| --- | --- | --- | --- |
| `vite` | `^6.0.7` | MIT License | Development server and production bundler |
| `@vitejs/plugin-react` | `^4.3.4` | MIT License | React JSX/Fast Refresh integration for Vite |
| `typescript` | `^5.7.2` | Apache License 2.0 | Static type checker and compiler |
| `vitest` | `^2.1.8` | MIT License | Unit and numerical verification test runner |
| `playwright-core` | `^1.58.2` | Apache License 2.0 | Headless browser end-to-end test driver |
| `@types/react` | `^18.3.12` | MIT License | TypeScript type definitions for React |
| `@types/react-dom` | `^18.3.12` | MIT License | TypeScript type definitions for React DOM |

Transitive dependencies installed by these packages remain governed by their respective MIT, ISC, Apache-2.0, or BSD-2-Clause/BSD-3-Clause licenses in `node_modules/`.

## Summary of License Texts

- **MIT License:** Permits commercial and non-commercial use, copying, modification, and distribution provided the copyright and permission notice are preserved. Software is provided "as is", without warranty.
- **Apache License 2.0:** Permits use, modification, and distribution with copyright, license, and attribution notices preserved, and includes an express patent license grant. Software is provided "as is".
- **BSD Licenses (2-Clause / 3-Clause, transitive dependencies):** Permit redistribution and use in source and binary forms with copyright notice preservation and disclaimer of warranty; 3-Clause also prohibits unauthorized endorsement using the contributors' names.

## Offline Asset Statement

- **No remote fonts** are fetched at runtime. Typography relies solely on local system font stacks.
- **No external CDNs** or remote scripts, stylesheets, or telemetry endpoints are loaded.
- **No third-party artwork** is bundled. Any vector marks (such as `public/assets/sakura-icon.svg`) and any ImageGen-generated decorative shells included in the repository are original project assets created for Sakura Atelier — Collision & Momentum Studio.

## Independence Notice

Sakura Atelier — Collision & Momentum Studio is an independent educational project. It is **not** affiliated with, sponsored by, or endorsed by PhET Interactive Simulations, any examination board, or any third-party curriculum publisher.
