# Copie chiffrée V05 hors du Mac — procédure préparée

État : l'archive `.v05enc` contient uniquement les essais fictifs. Aucune copie vers iPhone ou cloud n'a été lancée. La phrase **RYAD — V05 — Coffre des sauvegardes** ne doit jamais accompagner le fichier ; elle reste dans le gestionnaire privé et sa copie de récupération distincte.

## Contrôle avant transfert

1. Utiliser seulement la dernière archive **vérifiée** dans `.ryad-local/v05-neon-backups/` du candidat isolé. Le lanceur vérifie déchiffrement et empreinte après écriture. Ne pas renommer l'archive en PDF et ne pas en extraire le contenu pour le transfert.
2. Relever la taille et le SHA-256 du **fichier chiffré** sur le Mac (`shasum -a 256 <fichier>`). Le chemin et l'empreinte ne sont pas des mots de passe ; ne pas transmettre le contenu de l'archive en conversation.
3. Garder au moins une copie sur un support distinct du Mac ; l'iPhone peut constituer cette copie pour la recette fictive, sous réserve de l'espace disponible. Une copie dans le même dossier ou le même Mac ne protège pas contre la perte du Mac.

## AirDrop vers l'iPhone personnel

1. Sur Mac et iPhone, activer Bluetooth et Wi-Fi et rapprocher les appareils. Dans Finder, sélectionner uniquement le fichier `.v05enc`, puis **Partager → AirDrop → votre iPhone**. Vérifier le nom du destinataire avant envoi. Apple indique que les transferts AirDrop sont chiffrés ; selon la version, un transfert commencé à proximité peut continuer par Internet. [Apple — AirDrop sur Mac](https://support.apple.com/en-by/guide/mac-help/mh35868/mac), [Apple — AirDrop sur iPhone](https://support.apple.com/en-mide/guide/iphone/iphcd8b9f0af/ios).
2. Sur l'iPhone, accepter si une confirmation apparaît. Dans **Fichiers → Parcourir**, choisir **Sur mon iPhone** pour une copie locale, et vérifier présence, nom et taille du fichier. **iCloud Drive** désigne une synchronisation cloud distincte. [Apple — emplacements Fichiers](https://support.apple.com/en-la/102570).
3. Pour une première vérification forte, renvoyer cette copie iPhone vers le Mac sous un **nom différent** et comparer le SHA-256 des deux fichiers chiffrés. Ne jamais écraser l'original. Une taille identique seule ne prouve pas l'intégrité.
4. Conserver l'archive chiffrée et la phrase séparément. Ne pas joindre l'archive à un e-mail, message ou conversation. Répéter l'opération après chaque sauvegarde retenue ; appliquer ensuite la durée de conservation juridiquement validée.

## Cloud et données réelles

Ne pas choisir iCloud Drive, un fournisseur tiers ou une sauvegarde iCloud pour des **données réelles** avant validation des destinataires et transferts CNDP. « Sur mon iPhone » décrit l'emplacement du fichier dans Fichiers, mais ne démontre pas à lui seul l'absence de toute sauvegarde du téléphone. Apple distingue protection standard iCloud et Protection avancée des données ; cette dernière rend notamment iCloud Drive chiffré de bout en bout, mais exige une méthode de récupération et ne remplace pas les formalités relatives aux données personnelles. [Apple — sécurité iCloud](https://support.apple.com/en-us/102651), [Apple — Protection avancée](https://support.apple.com/en-gb/108756).

La copie iPhone est un **complément**. Pour une reprise fiable, tester régulièrement la restauration dans une base isolée et conserver une seconde copie indépendante si le volume de données réelles le justifie. Les quotas gratuits et l'espace libre doivent être vérifiés avant transfert ; aucune offre payante n'est nécessaire pour la procédure locale/AirDrop.
