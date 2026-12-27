# Cinder Crypt — Édition des Ombres (v2.0)

Action-RPG **2D Pixel Art Dark Fantasy** inspiré de *Diablo* et *Minecraft Dungeons*, sous forme d'**Application Web / PWA** 100 % autonome (aucune image, police ou ressource audio externe).

Jouable directement sur **PC**, **iPhone** et **Android** (téléphone et tablette) :
- **Lien direct** : https://ovarloud.github.io/cinder-crypt/

---

## Nouveautés v2.0

### 3 Mondes & 3 Étages par monde (9 cartes)
1. **Catacombes des Cendres** (*Niv. 1+*) — Boss : **Malakor, Seigneur des Cendres**
2. **Marais Putride** (*Niv. 3+*) — Boss : **Vespera, Mère des Marais** (brume verte, flaques d'acide & poison)
3. **Sanctuaire d'Obsidienne** (*Niv. 5+*) — Boss : **Azrael, Archidémon d'Obsidienne** (basalte, lave & météores)

Chaque monde traverse 3 architectures distinctes : *Nef à piliers*, *Labyrinthe à 4 salles*, puis *Sanctuaire octogonal du Boss* — avec **minimap explorée** en temps réel et **yeux lumineux des monstres visibles dans l'obscurité**.

### 2 Classes, 6 Types d'Armes, Boucliers & Carquois
- **Chevalier des Cendres** (mêlée, bouclier, *Onde de Cendre* 360°)
- **Chasseur de l'Ombre** (distance, critique, *Salve Fantôme* perforante avec recul tactique)
- **Armes** : Épée, Hache, Dagues jumelles, Masse (étourdissement), Arc et Arbalète (perce-armure)
- **Main gauche** : Bouclier (chance de blocage réduisant les dégâts de 65 %) ou Carquois (vitesse d'attaque & critique)

### 6 Types de Monstres, Élites & Boss à 3 phases
- *Squelette*, *Goule* (rapide), *Archer Squelette*, *Cultiste* (boules de feu / poison), *Spectre* (traverse les piliers), *Colosse* (blindé)
- **Élites** avec affixes : *Rapide*, *Vampirique*, *Enflammé*, *Cuirassé*
- **Boss** à 3 phases (100 % / 65 % / 30 %) avec zones AoE, **charge directionnelle télégraphiée**, novas radiales et invocation de sbires.

### Table d'Enchantement (façon Minecraft)
Ramassez des **Essences d'Âme** (cyan) sur les monstres, élites, coffres et boss, puis enchantez vos objets depuis l'**onglet ✦ Enchantement** du Sac ou à l'**Autel d'Enchantement** présent dans chaque étage :
- **Mêlée** : *Tranchant*, *Aura de Feu*, *Recul*
- **Arc / Arbalète** : *Puissance*, *Flamme*, *Tir Multiple* (3 ou 5 flèches !), *Perforation*
- **Toutes armes** : *Butin*, *Siphon*
- **Armures & Boucliers** : *Protection*, *Épines*, *Égide* (boucliers)
- **Armures & Anneaux** : *Célérité*, *Fortune* (anneaux)

### Pixel Art 32×32 / 48×48 affiné
Personnages expressifs (visage détaillé, casque ailé / capuche de chasseur), affichage dynamique de l'arme et du bouclier équipés, halos de torches teintés par biome et effets visuels d'enchantement.

---

## Commandes locales

```bash
npm install
npm run dev -- --host   # Jouer sur le PC et en Wi-Fi local
npx tsc --noEmit        # Vérifier les types TypeScript
npm test                # Lancer les tests unitaires Vitest
npm run build           # Compiler dans dist/
```

## Contrôles

- **PC** : `ZQSD` / `WASD` / Flèches (déplacement), `Clic G` maintenable (attaque / tir vers le curseur), `Espace` / `Clic D` (*Onde* ou *Salve*), `Shift` (Dash), `Q` / `H` / `R` / `1` (Potion), `E` (Ramasser / Coffre / Autel / Portail), `I` / `Tab` (Sac & Enchantement), `Échap` (Pause).
- **Mobile & Tablette** : Joystick flottant gauche, boutons droits (*Frapper* maintenable avec visée auto, *Onde/Salve*, *Dash*, *Potion*, bouton contextuel *Prendre / Ouvrir / Autel / Portail*).
