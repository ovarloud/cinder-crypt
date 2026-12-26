# Cinder Crypt — Crypte des Cendres

Prototype d'Action-RPG **2D Pixel Art Dark Fantasy** inspiré de *Diablo I* et *Children of Morta*, conçu en **Application Web / PWA** 100 % autonome (fonctionne hors-ligne, aucune image, police ou ressource audio externe).

Jouable en solo avec sauvegarde locale sur **PC**, **iPhone** (Safari) et **Android** (téléphone et tablette).

---

## Démarrage rapide (sur votre PC)

```bash
cd cinder-crypt
npm install
npm run dev -- --host
```

Ouvrez ensuite l'URL affichée par Vite dans votre navigateur (sur le PC ou depuis votre téléphone connecté au **même réseau Wi-Fi**).

### Commandes disponibles

| Commande | Action |
| :--- | :--- |
| `npm run dev -- --host` | Lance le serveur local accessible sur votre réseau Wi-Fi |
| `npx tsc --noEmit` | Vérifie les types TypeScript (mode strict) |
| `npm test` | Exécute les tests unitaires Vitest |
| `npm run build` | Compile le bundle de production dans `dist/` |
| `npm run preview -- --host` | Sert le build de production localement (avec Service Worker actif) |
| `npm run icons` | Régénère les icônes PNG de la PWA dans `public/icons/` |

---

## Jouer et installer sur iPhone & Android (Wi-Fi local)

1. Lancez le jeu sur votre PC avec :
   ```bash
   npm run build
   npm run preview -- --host
   ```
   (Ou `npm run dev -- --host` pour tester rapidement.)
2. Relevez l'adresse réseau affichée par Vite (par exemple `http://192.168.1.42:4173`).
3. Sur votre téléphone ou tablette connecté au **même Wi-Fi**, ouvrez cette adresse dans **Safari** (iPhone/iPad) ou **Chrome** (Android).
4. **Installation sur l'écran d'accueil :**
   - **iPhone / iPad (Safari)** : appuyez sur **Partager** → **Sur l'écran d'accueil** → **Ajouter**.
   - **Android (Chrome)** : ouvrez le menu **⋮** → **Installer l'application** (ou **Ajouter à l'écran d'accueil**).

> **Note HTTPS / Hors-ligne sur mobile :** Les Service Workers et l'installation PWA complète sur Chrome Android / Safari iOS nécessitent un contexte sécurisé (`https://` en production, ou `localhost`). Sur un réseau Wi-Fi local en simple `http://`, vous pouvez déjà jouer et épingler le raccourci sur l'écran d'accueil ; pour tester le mode hors-ligne complet, passez par un tunnel HTTPS local ou un hébergement HTTPS ultérieur.

---

## Contrôles

### PC (AZERTY & QWERTY natifs)
Les déplacements utilisent `KeyboardEvent.code`, ce qui fonctionne nativement en **ZQSD** (AZERTY) et **WASD** (QWERTY) ainsi qu'avec les flèches.

| Touche / Action | Effet |
| :--- | :--- |
| `ZQSD` / `WASD` / Flèches | Se déplacer (8 directions) |
| `Clic gauche` (maintenable) | Attaquer vers le curseur / cliquer un coffre ou un objet proche |
| `Espace` ou `Clic droit` | **Onde de Cendre** (compétence AoE, 30 Cendre) |
| `Shift` | **Esquive / Dash** avec invulnérabilité |
| `Q`, `H`, `R` ou `1` | Boire une **Fiole de Sang** (+45 % PV max) |
| `E` | Ramasser un objet, ouvrir un coffre ou entrer dans le portail |
| `I` ou `Tab` | Ouvrir / fermer l'inventaire et l'équipement |
| `Échap` | Menu Pause & Paramètres |

### Tactile (iPhone, Android téléphone & tablette)
Les contrôles tactiles s'affichent automatiquement sur écran tactile (et peuvent être forcés sur **Toujours** ou **Masqué** dans le menu **Pause** pour tester sur PC).

- **Moitié gauche** : joystick virtuel flottant (multi-touch indépendant).
- **Bas droit** :
  - **Frapper** (maintenable pour enchaîner les attaques avec visée automatique).
  - **Onde** (compétence AoE avec jauge de recharge).
  - **Dash** (esquive rapide).
  - **Potion** (affiche le nombre de charges).
  - **Prendre / Ouvrir / Portail** (bouton contextuel qui apparaît automatiquement à proximité).

---

## Architecture du projet

```text
cinder-crypt/
├── public/
│   ├── manifest.webmanifest   # Manifeste PWA
│   ├── sw.js                  # Service Worker hors-ligne
│   └── icons/                 # Icônes PNG générées localement
├── scripts/
│   └── generate-icons.mjs     # Générateur PNG pur Node (sans dépendance)
├── src/
│   ├── game/                  # Simulation pure (testable sans DOM)
│   │   ├── types.ts           # Types, raretés, slots, événements
│   │   ├── stats.ts           # Stats, courbe d'XP, armure, critiques, comparaison
│   │   ├── loot.ts            # Génération de loot pondérée (4 raretés)
│   │   ├── map.ts             # Arène de crypte & collisions glissantes
│   │   ├── combat.ts          # Géométrie d'arc & auto-aim tactile
│   │   ├── engine.ts          # Boucle de jeu, vagues, Boss, coffres, inventaire
│   │   └── __tests__/         # Tests unitaires Vitest
│   ├── render/
│   │   ├── sprites.ts         # Sprites pixel art pré-rendus sur canvases offscreen
│   │   └── renderer.ts        # Rendu HiDPI net, halos de torches, faisceaux de loot
│   ├── audio/
│   │   └── sfx.ts             # Effets sonores rétro Web Audio API (déblocage iOS)
│   ├── input/
│   │   ├── keyboardMouse.ts   # Entrées PC AZERTY/QWERTY + souris
│   │   ├── touch.ts           # Joystick & boutons multi-touch
│   │   └── controller.ts      # Fusion des entrées par frame
│   ├── storage/
│   │   └── save.ts            # Sauvegarde JSON versionnée dans localStorage
│   ├── ui/
│   │   └── hud.ts             # Orbes de vie/Cendre, barre de boss, inventaire, pause
│   ├── styles.css             # Design gothique responsive + safe areas iOS
│   └── main.ts                # Point d'entrée et boucle requestAnimationFrame
└── index.html
```

---

## Arbitrages & équilibrage du prototype

- **1 classe (*Chevalier des Cendres*), 1 arène, 3 vagues** : Squelettes (mêlée), Cultistes (projectiles de braise), puis **Seigneur des Cendres** (mini-boss à 2 phases avec attaques de zone télégraphiées esquivables au Dash).
- **Équipement persistant** : 3 emplacements (*Arme*, *Armure*, *Anneau*), 4 raretés (*Commun*, *Magique*, *Rare*, *Légendaire*) et sac de 12 emplacements avec comparaison verte/rouge.
- **Économie de Cendre** : chaque coup de lame génère +10 Cendre (plus régénération lente), afin d'encourager un rythme offensif pour lancer *Onde de Cendre* (coût : 30).
