# Client musical Linux

Projet provisoire d’un client Deezer non officiel pour Linux, sans affiliation avec Deezer.

> **Prototype expérimental** — Ce projet n’a pas vocation à être distribué à grande échelle. Son fonctionnement, sa sécurité et sa compatibilité avec Deezer ne sont pas garantis. Chacun peut l’utiliser à ses propres risques.

Code distribué sous licence [GPL-3.0-only](LICENSE).

## Prérequis

- Node.js 24 LTS (voir `.nvmrc`)
- pnpm 12.26.0, installé globalement avec npm
- Une connexion internet et un compte Deezer

## Développement

```bash
nvm use
npm install --global pnpm@12.26.0
pnpm install
pnpm start
```

## Vérifications

```bash
pnpm typecheck
pnpm build
pnpm test
```

## Intégration continue

[![CI](https://github.com/bloron/deezer-linux-client/actions/workflows/ci.yml/badge.svg)](https://github.com/bloron/deezer-linux-client/actions/workflows/ci.yml)

Les push sur `main` et les pull requests déclenchent un workflow GitHub Actions sur Ubuntu 24.04. Il installe pnpm avec npm, vérifie TypeScript, lance les tests et construit l’AppImage et le `.deb`. Les deux paquets sont téléchargeables pendant 14 jours dans la section **Artifacts** du run, depuis l’onglet [Actions](https://github.com/bloron/deezer-linux-client/actions). Le workflow ne crée **aucune release GitHub** et ne publie pas automatiquement les paquets.

## Paquets Linux

Construire les deux paquets (x86-64 sur une machine x86-64) :

```bash
pnpm build:linux
```

Les fichiers `release/deezer-linux-client-0.1.0-amd64.deb` et `release/deezer-linux-client-0.1.0-x86_64.AppImage` sont générés localement et ne sont pas suivis par Git. L’icône du paquet, indépendante de la marque Deezer, peut être régénérée avec `pnpm generate:icon`.

Pour installer le paquet Debian/Ubuntu :

```bash
sudo apt install ./release/deezer-linux-client-0.1.0-amd64.deb
deezer-linux-client
```

Le `.deb` installe automatiquement son propre profil AppArmor dans `/etc/apparmor.d/deezer-linux-client` (retiré à la désinstallation). Il **ne remplace pas** le profil de développement `/etc/apparmor.d/linux-music-client`.

Pour lancer l’AppImage :

```bash
./release/deezer-linux-client-0.1.0-x86_64.AppImage
```

Elle nécessite FUSE 2 (`libfuse2` ou `libfuse2t64`, suivant la version d’Ubuntu). Sans FUSE 2, l’extraction temporaire fonctionne sur certaines machines avec `APPIMAGE_EXTRACT_AND_RUN=1 ./release/deezer-linux-client-0.1.0-x86_64.AppImage`, mais elle est plus lente. L’AppImage n’installe **pas** de profil AppArmor : si le sandbox Chromium échoue avec `No usable sandbox`, privilégie le `.deb` plutôt que `--no-sandbox`. L’installation, la connexion, la lecture et le tray ont été validés avec le `.deb` sur Ubuntu ; l’AppImage n’a été démarrée ici que par extraction, sans test de lecture.

L’application affiche le lecteur web officiel Deezer. L’identification du navigateur retire les marqueurs propres à Electron tout en conservant la version réelle de Chromium ; cela ne change ni les codecs ni les capacités DRM. La lecture dépend toujours de la compatibilité de Deezer avec ce navigateur. Les sessions du navigateur sont conservées dans le profil utilisateur Electron.

La barre de menus native Electron est masquée par défaut ; appuie sur **Alt** pour l’afficher temporairement. Elle propose un menu **Préférences** ; les menus de Deezer et celui du tray restent disponibles.

## Instance unique

Une seule instance peut utiliser un même profil utilisateur. Si l’application est lancée une seconde fois, elle réaffiche la fenêtre déjà ouverte (même cachée dans le tray ou minimisée) sans créer un autre lecteur. Le verrou est propre au profil Electron : un profil de données distinct reste indépendant.

## Ouvrir un lien Deezer

Passe une URL Deezer à la commande du paquet installé :

```bash
deezer-linux-client 'https://www.deezer.com/fr/album/123'
```

Le lien s’ouvre dans la fenêtre existante, ou lance l’application si elle est fermée. Les URL HTTPS de `deezer.com`, `www.deezer.com`, `account.deezer.com` et les liens courts `link.deezer.com` sont acceptés ; les autres URL passées en argument sont ignorées. Il n’y a **aucune intégration au navigateur** : cliquer sur un lien dans celui-ci continue de l’ouvrir normalement, et le client ne se déclare pas navigateur par défaut. L’AppImage accepte aussi les URL en argument.

## Démarrage à la connexion

Dans le **paquet `.deb` installé**, clique sur **Démarrage à la connexion : désactivé** dans le menu **Préférences** du tray ou de la barre native (**Alt**) pour activer le démarrage automatique (désactivé par défaut). Le libellé passe alors à **activé** dans les deux menus ; un nouveau clic le désactive. Le client créera `~/.config/autostart/deezer-linux-client.desktop` (ou sous `$XDG_CONFIG_HOME/autostart`) ; désactiver l’option retire cette entrée. Il ne modifie ni une entrée préexistante qu’il ne reconnaît pas, ni les paramètres globaux du système. La fenêtre reste masquée au démarrage automatique, mais une ouverture manuelle affiche la fenêtre ; aucune lecture n’est déclenchée volontairement. Si le tray n’est pas disponible, la fenêtre reste visible. Cette option n’est pas affichée en développement ni dans l’AppImage.

## Préférences

Le tray et la barre native (**Alt → Préférences**) affichent les mêmes réglages et synchronisent leurs états. **Fermer la fenêtre : masquer** est le choix par défaut ; clique dessus pour passer à **quitter** (et inversement). Ce choix est conservé dans `preferences.json` du profil utilisateur Electron. Quand **quitter** est sélectionné, le bouton Fermer termine l’application, même pendant la lecture et si d’autres fenêtres Deezer sont ouvertes. Un refus de fermeture émis par la page est ignoré uniquement lors d’une demande explicite de fermeture ; sa gestion de la navigation reste inchangée. Si le tray est indisponible, fermer la fenêtre termine toujours l’application. Le réglage du démarrage à la connexion reste réservé au `.deb` installé. Il n’y a pas de réglage de notifications : l’application n’en émet pas encore.

## Contrôles multimédias Linux (MPRIS)

Chromium, intégré à Electron, publie déjà le lecteur Deezer sur D-Bus sous un nom du type `org.mpris.MediaPlayer2.chromium.instance<PID>`, avec l’identité `linux-music-client`. Il fournit l’état de lecture, le titre, l’artiste, l’album, la pochette ainsi que les commandes lecture/pause, suivant, précédent et recherche dans le titre. L’application n’ajoute donc **pas de second lecteur MPRIS**, qui ferait apparaître des contrôles en double.

Pour vérifier la présence du lecteur pendant la lecture :

```bash
busctl --user list | grep org.mpris.MediaPlayer2.chromium
```

Si `playerctl` est installé, `playerctl -l` permet de voir le lecteur ; utilise son nom affiché avec `playerctl -p NOM_DU_LECTEUR metadata` ou `playerctl -p NOM_DU_LECTEUR play-pause`. Le nom et le PID changent à chaque lancement. Les touches multimédias dépendent aussi de leur configuration dans l’environnement de bureau : teste-les directement dans GNOME ou KDE.

## Icône de tray

L’icône de la zone de notification permet d’afficher ou masquer la fenêtre. Fermer la fenêtre la masque sans arrêter la musique ; utilise **Quitter** dans le menu du tray pour terminer l’application. Les commandes de lecture du tray passent par le lecteur MPRIS de cette instance Electron et nécessitent `busctl` (fourni par `systemd` sur Ubuntu/Debian). Elles sont disponibles après le démarrage du lecteur Deezer. Selon l’environnement de bureau, notamment GNOME, l’affichage de l’icône de tray peut nécessiter une extension StatusNotifier/AppIndicator.

## Sandbox sur Ubuntu

Sur Ubuntu 23.10+, AppArmor peut refuser la création des namespaces du sandbox Chromium pour le binaire Electron installé dans `node_modules`. Si `pnpm start` échoue avec `No usable sandbox`, crée un profil **ciblé sur le chemin absolu du binaire** (à refaire si ce chemin change après une mise à jour d’Electron) :

```bash
ELECTRON_BIN="$(realpath node_modules/electron/dist/electron)"
printf 'abi <abi/4.0>,\ninclude <tunables/global>\nprofile linux-music-client "%s" flags=(unconfined) {\n  userns,\n}\n' "$ELECTRON_BIN" | sudo tee /etc/apparmor.d/linux-music-client > /dev/null
sudo apparmor_parser -r /etc/apparmor.d/linux-music-client
pnpm start
```

**Après un `pnpm install` ou un changement de dépendances**, le chemin sous `node_modules/.pnpm/` peut changer même si la version d’Electron reste identique. Si l’erreur SUID réapparaît, ferme l’application et **réexécute tout le bloc ci-dessus** : `realpath` récupère le nouveau binaire et `apparmor_parser -r` remplace le profil de développement existant. Ne modifie pas les droits de `chrome-sandbox` dans `node_modules` pour contourner ce problème.

Le profil `unconfined` est une exception AppArmor **limitée à ce chemin** pour permettre `userns` ; le sandbox Chromium reste actif. Ne lance pas ce client web avec `--no-sandbox` et ne désactive pas la restriction AppArmor globalement. Ce profil donne aussi le droit `userns` à tout autre binaire exécuté à ce chemin : ne place pas le projet dans un dossier accessible en écriture à d’autres utilisateurs.

### Retirer l’autorisation AppArmor

Ferme d’abord l’application, puis décharge le profil **avant** de supprimer son fichier :

```bash
sudo apparmor_parser -R /etc/apparmor.d/linux-music-client
sudo rm /etc/apparmor.d/linux-music-client
```

Cette procédure ne retire que l’exception `userns` créée pour ce projet ; elle ne change pas la configuration globale d’AppArmor. Sans autre méthode de sandbox configurée, `pnpm start` échouera de nouveau avec `No usable sandbox` sur les systèmes concernés.

## Limites de cette étape

Seuls `deezer.com`, `www.deezer.com`, `account.deezer.com` et `link.deezer.com` peuvent s’ouvrir dans l’application. Les autres liens HTTPS rencontrés pendant la navigation s’ouvrent dans le navigateur système ; les liens non HTTPS sont bloqués. Certains parcours de connexion utilisant un fournisseur externe peuvent donc ne pas fonctionner pour l’instant. Les permissions web (microphone, notifications, etc.) sont refusées.

## Diagnostic de lecture

Si Deezer affiche « cette version de ton navigateur » ou refuse de lire un morceau, vérifie d’abord que la lecture fonctionne sur le même compte dans un Chrome ou Firefox récent. Pour examiner le navigateur intégré, ouvre les outils de développement :

```bash
DEEZER_DEBUG=1 pnpm start
```

Dans l’onglet **Console**, exécute la commande suivante **sur la page Deezer** :

```js
({
  userAgent: navigator.userAgent,
  brands: navigator.userAgentData?.brands,
  audio: ['audio/mpeg', 'audio/mp4; codecs="mp4a.40.2"', 'audio/ogg; codecs="vorbis"']
    .map(type => [type, document.createElement('audio').canPlayType(type)])
})
```

Après chaque modification de l’identification du navigateur, ferme et relance complètement l’application avant de réessayer la lecture. Compare ces résultats avec ceux de Chrome ou Firefox. Ne partage pas de captures des onglets *Network* ou *Application* : ils peuvent contenir des identifiants de session. Ce diagnostic ne prouve pas à lui seul la compatibilité avec une éventuelle protection DRM ; il aide à distinguer un navigateur refusé d’un codec manquant.
