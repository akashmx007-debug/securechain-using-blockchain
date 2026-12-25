# Securechain

Follow a product from its maker to its customer. Every hand-over is signed by the account that made it and recorded on an Ethereum blockchain, so the history cannot be edited afterwards, and anyone can read it without a wallet.

**[Open the live site](https://akashmx007-debug.github.io/securechain-using-blockchain/)**. It reads [this contract](https://sepolia.etherscan.io/address/0x05A1fe245c2276AEc928164244e9d22baa5a57b9) on the Sepolia test network, where nothing costs real money.

![The overview: every product stands at the step it has reached](images/screens/overview.png)

| Trace page, open to anyone | On a phone |
| --- | --- |
| ![The trace page with history, route and receipts](images/screens/trace.png) | ![The overview on a phone](images/screens/phone.png) |

## Try it on your computer

You need [Node.js](https://nodejs.org) 20.19 or newer. You do not need a wallet, an account or real money.

```
npm run setup
npm run dev
```

The second command starts a private blockchain, puts the contract on it, adds 28 sample products and opens the app at <http://localhost:5173>. Use the menu at the top right to act as a manufacturer, third party, delivery hub, customer or administrator. Stop everything with Ctrl+C. The private blockchain is forgotten when it stops, so each start is a clean one.

## The nine steps

| | Step | Signed by | Contract call |
| --- | --- | --- | --- |
| 1 | Registered | Manufacturer | `manufactureProduct` |
| 2 | Bought by third party | Any third party | `purchaseByThirdParty` |
| 3 | Shipped by manufacturer | The manufacturer that made it | `shipToThirdParty` |
| 4 | Received by third party | The third party that bought it | `receiveByThirdParty` |
| 5 | Bought by customer | Any customer | `purchaseByCustomer` |
| 6 | Shipped by third party | The third party that owns it | `shipByThirdParty` |
| 7 | Received at delivery hub | Any delivery hub | `receiveByDeliveryHub` |
| 8 | Shipped by delivery hub | The hub that has it | `shipByDeliveryHub` |
| 9 | Received by customer | The customer that bought it | `receiveByCustomer` |

The contract refuses a step that is out of order, signed by the wrong account, or missing details. The account that deploys the contract is the administrator, and only it can grant or remove roles.

## How it works

```mermaid
flowchart LR
    P[People with a role] --> A
    V[Anyone, without a wallet] --> A
    A[App<br>React, Material UI, Vite] -- "reads" --> R[Blockchain node]
    A -- "asks for a signature" --> W[Browser wallet]
    W -- "signed step" --> R
    R --> C[SupplyChain contract<br>Solidity, OpenZeppelin]
```

There is no server and no database. The contract holds every record, and the app is a set of static files.

| Folder | What is in it |
| --- | --- |
| `contracts/` | The contract (`SupplyChain.sol`) and its data types (`Structure.sol`) |
| `test/` | Tests for the contract, and for the agreement between the contract and the app |
| `scripts/` | Deploying, sample products, and `npm run dev` |
| `client/src/chain/` | Everything that talks to the blockchain or a wallet. No other folder does. |
| `client/src/context/` | The current account, the products, and the one path that every signature takes |
| `client/src/pages/`, `client/src/components/` | The screens |
| `client/test/` | Tests for the app, two of them on a real local blockchain |

A new step in the journey needs three changes: the function in `SupplyChain.sol`, its name in `client/src/chain/lifecycle.js`, and a run of `npm run deploy:local`, which refreshes the app's copy of the contract interface. `npm test` fails if the two disagree.

## Commands

| Command | What it does |
| --- | --- |
| `npm run setup` | Installs the contract tools and the app |
| `npm run dev` | Starts everything on your computer |
| `npm test` | Runs all tests, for the contract and the app |
| `npm run lint` | Checks the app's code for mistakes |
| `npm run build` | Makes the files to publish, in `client/dist` |
| `npm run deploy:sepolia` | Puts the contract on the Sepolia test network |
| `npm run sample:sepolia` | Adds nine sample products there |

GitHub runs the lint check, the tests and the build on every push.

## Settings

The app works without any settings. To change one, copy `client/.env.example` to `client/.env.local`, which Git ignores.

| Setting | Meaning |
| --- | --- |
| `VITE_CHAIN_ID` | `31337` for the blockchain on your computer (the default), `11155111` for Sepolia |
| `VITE_RPC_URL` | Where to read the blockchain. Empty uses a public address. |
| `VITE_GOOGLE_MAPS_API_KEY` | Optional. Shows routes on a Google map. Without it, the app draws them itself. |

These values end up in the published website, where anyone can read them. Never put a private key there, and restrict a Google key to your own web address.

## Put it online

1. Make a new wallet, only for this, and get free test ETH for it from a Sepolia faucet. Never use a wallet that holds real money.
2. Store its key outside this folder. You are asked to paste it, and it is not shown:
   ```
   npx hardhat vars set DEPLOYER_PRIVATE_KEY
   ```
3. Run `npm run deploy:sepolia`, then commit the change it makes to `client/src/chain/deployments.json`. The website finds the contract through that file.
4. On GitHub, open **Settings > Pages** and choose **GitHub Actions** as the source.
5. Push to `main`. When every check passes, GitHub publishes the site.
6. Connect the deploying wallet to the site and grant the first roles. To fill the site with nine sample products instead, run `npm run sample:sepolia`.

## Good to know

- Everything on a public blockchain is public for good, including names, prices and places. Do not record personal details.
- The contract records what people sign. It cannot check that a parcel really was where they say.
- Prices are recorded, not paid. No money moves through the contract.
- A step cannot be undone, and a product cannot be cancelled or returned.
- Hardhat stays on version 2 because version 3 needs Node.js 22 or newer. `overrides` in `package.json` gives its older tools patched versions.
- `contracts/rolesUtils[deprecated]/` and the older pictures in `images/` belong to the first version and are not used.

## Licence

[MIT](LICENSE). The contract builds on [OpenZeppelin Contracts](https://github.com/OpenZeppelin/openzeppelin-contracts), which is also MIT.
