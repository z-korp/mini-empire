# Notes pour le post

Mesures du 24/12/2026 : Ryzen 7 9700X (16 fils), Windows 11, WSL Ubuntu 24.04, Edge 159, Node 24.

## Versions

- Blood 0.0.22, installé avec le `install.sh` officiel ; `blood --version` : `blood 0.0.22 (#22a8a91f, store vintage #97d9c993)`
- clang et wasm-ld de l'archive officielle LLVM 23.1.8

## Taille

| | Lignes |
|---|---|
| Blood, jeu, ordinateur et mode automatique | 866 |
| Blood, tests (15) | 206 |
| JavaScript, affichage et entrées (`web/game.js`) | 277 |
| JavaScript, serveur local (`serve.mjs`) | 16 |
| HTML et CSS | 54 |

Lignes totales des fichiers, commentaires et lignes vides compris.

| wasm | Brut | gzip -9 |
|---|---|---|
| livré (option par défaut) | 32 593 octets | 11 120 octets |
| avec `--opt z` (essai, non livré) | 22 178 octets | 9 004 octets |

La première preuve (un villageois qui récolte) pesait 4 388 octets.
Le wasm n'importe aucune fonction de JavaScript.

## Compilation

Dossier neuf, `BLOOD_OBJ_CACHE=0`, une seule mesure par ligne. La bibliothèque standard est livrée précompilée avec Blood.

| | À froid | Après une ligne changée |
|---|---|---|
| `blood check` | 659 ms | 342 ms |
| `blood build` vers wasm | 1 143 ms | 1 173 ms |
| `blood build` natif | 3 344 ms | non mesuré |
| `blood test` | 810 ms | 466 ms |

## 10 000 parties, l'ordinateur contre lui-même

Commande : `mini 10000 1` (graines 1 à 10 000), binaire natif, 16 fils.

| | |
|---|---|
| Parties | 10 000 |
| Durée totale du calcul | 9,7 s |
| Durée moyenne d'une partie | 3 min 44 s de jeu |
| Victoires bleu | 4 708 (47,0 %) |
| Victoires rouge | 4 676 (46,7 %) |
| Égalités (les deux forums tombent au même pas) | 616 (6,1 %) |
| Parties finies après l'incendie de 4:10 | 3 046 (30,4 %) |
| Finies entre 2 et 3 min | 1 105 |
| Finies entre 3 et 4 min | 5 190 |
| Finies entre 4 et 5 min | 3 705 |
| Camps passés au second âge | 98,5 % |
| Lanciers | 144 574 (30,8 % des soldats) |
| Archers | 185 855 (39,7 %) |
| Cavaliers | 137 509 (29,3 %) |
| Villageois formés | 188 613 |

Sur les graines 1 à 1 000, le wasm (dans Node) et le binaire natif donnent les mêmes victoires et les mêmes nombres d'unités formées. Le wasm y calcule 4 452 523 pas en 9,3 s sur un seul fil.

Ces parties utilisent le niveau plein. Face à un joueur, l'ordinateur décide toutes les deux secondes au lieu d'une et n'attaque pas avant 2:00.

### Équilibrage, 1 000 parties par essai, sauf le premier (400)

| Version | Bleu / rouge / égalité | Finies après l'incendie |
|---|---|---|
| Premier jet (400 parties) | 32,2 / 32,5 / 35,2 % | 92,0 % |
| L'ordinateur attaque quand il a l'avantage | 41,5 / 45,6 / 12,9 % | 57,9 % |
| Soldats plus forts contre les bâtiments, forum moins | 42,9 / 47,5 / 9,6 % | 29,9 % |
| Assaut général avant l'incendie | 44,9 / 48,5 / 6,6 % | 29,2 % |
| Second âge moins cher et plus tôt (retenu) | 48,4 / 46,2 / 5,4 % | 28,2 % |

## Parties jouées dans Edge

Jouées par un script qui pilote la vraie page à la souris et au clavier, pas par une personne. Console vide à chaque fois, « Rejouer » vérifié.

- Version finale : trois victoires (3:00, 3:05, 4:15) et deux défaites (3:22, 3:51).
- Avant d'adoucir l'ordinateur : trois défaites (2:08 sans rien faire, 2:36, 2:52). C'est ce qui a décidé de l'adoucir.
- Joueurs simulés sur le wasm, 200 parties chacun : 1 victoire en envoyant les soldats un par un, 40 en attaquant par groupes de 8, 131 par groupes de 10 avec le second âge.

## Ce qui a plu

- Le passage au wasm a marché du premier coup, sans outil autour : une commande, aucune fonction à fournir côté JavaScript.
- La mémoire partagée est simple : une `struct` `@repr(C)` prêtée par JavaScript à chaque appel (`mut g: Game`), relue comme un `Int32Array`.
- Le test à graines (`test "..." (seed: u64)`) a trouvé un vrai bug dès son premier lancement. Un soldat gardait l'ancienne cible en passant d'une unité à un bâtiment ; l'accès hors limites a été arrêté et localisé :

  ```
  fail cases=1 seed=0: blood trap: bounds_check in mini:mini.Game.act at sim/step.blood:162: index 40 out of bounds for len 32
  ```

- Répartir les parties sur tous les cœurs tient en une ligne : `provide { std.tasks.PoolTasks } { std.tasks.par_map_dynamic(seeds, 8, play) }`.
- `SKILL.md` et `blood guide` ont suffi pour écrire le jeu sans deviner la syntaxe. Le code a été accepté après la correction d'un seul refus.

## Ce qui a coincé

- Une fonction `@export` ne peut pas être appelée depuis Blood, donc ni par le mode automatique ni par les tests. Il a fallu un fichier de pont, `sim/bridge.blood` :

  ```
  [check] rejected service_wiring: an `@export` function is a native library root: calling it from Blood would reach capabilities only a root may hold; call a plain Blood helper with explicit `needs` instead (mini.play) at sim/main.blood:9:5 (expr 3)
  ```

- `blood test` échoue quand il n'y a aucun test, ce qui arrête un script de build :

  ```
  refused : no matching tests
  ```

- `blood lint` a signalé la copie implicite de l'état du jeu et un test qui pouvait passer sans rien vérifier. Les deux remarques étaient justes :

  ```
  mini.Game: advice lint[large_copy_struct] (mini.Game): `@derive(Copy)` struct `mini.Game` is 6848 bytes (limit 64 bytes)
  ```

- Blood demande clang et wasm-ld. Sans droits administrateur, il faut l'archive LLVM complète : 2 015 234 364 octets à télécharger pour quelques binaires.
- JavaScript lit l'état par numéros de champ écrits à la main. `game.js` vérifie seulement la taille totale au démarrage : intervertir deux champs passerait inaperçu.

## Captures

- `docs/economie.png` : les deux camps à 1:20
- `docs/partie.png` : assaut sur le camp rouge à 2:40
- `docs/victoire.png` : écran de fin
