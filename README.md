# Mini Empire

Petit jeu de stratégie temps réel dans le navigateur, joueur contre ordinateur, en 3 à 5 minutes.
La simulation et l'ordinateur sont écrits en [Blood](https://github.com/anomalyco/blood) **0.0.22** (version figée dans `package.blood`) et compilés en WebAssembly. JavaScript ne fait que l'affichage et les entrées.

![Une partie en cours](docs/partie.png)

## Jouer

Depuis Windows, avec Node, dans ce dossier :

```
node serve.mjs
```

Puis ouvrir http://localhost:8080. Le wasm est dans le dépôt : rien à compiler.
`http://localhost:8080/?graine=7` rejoue toujours contre le même adversaire.

| Action | Commande |
|---|---|
| Sélectionner | clic ou rectangle (un rectangle qui contient des soldats ignore les villageois) |
| Aller, récolter, bâtir, attaquer | clic droit |
| Produire | boutons, ou `V` villageois, `L` lancier, `A` archer, `C` cavalier, `E` second âge |
| Construire | `M` maison, `K` caserne, puis clic sur la carte |

Lancier bat cavalier, cavalier bat archer, archer bat lancier. Le premier forum qui tombe perd.
À 4:10 les deux forums prennent feu, ce qui borne la durée des parties.

## Compiler

Sous WSL ou Linux x86-64 (AVX2), avec Blood 0.0.22 dans `~/.blood` et une archive LLVM officielle (clang et wasm-ld) dans `~/llvm` :

```
sh build.sh
```

Le script copie les sources dans `~/.cache/mini-empire` (hors de `/mnt/c`, plus lent), lance `blood check`, `blood test` et `blood lint`, puis produit `web/mini.wasm` et le binaire du mode automatique. `BLOOD_CC` et `BLOOD_WASM_LD` désignent un autre LLVM.

## L'ordinateur contre lui-même

```
~/.cache/mini-empire/mini 10000 1    # nombre de parties, première graine
```

## Fichiers

- `sim/game.blood` : état, règles chiffrées, carte
- `sim/orders.blood` : commandes et leurs refus
- `sim/step.blood` : un pas de simulation (1/20 s)
- `sim/ai.blood` : l'ordinateur
- `sim/bridge.blood` : fonctions exportées vers JavaScript
- `sim/main.blood` : mode sans affichage
- `sim/game_tests.blood` : tests des règles
- `web/` : affichage et entrées
- `NOTES.md` : chiffres mesurés et retour d'expérience sur Blood
