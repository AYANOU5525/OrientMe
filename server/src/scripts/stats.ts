// Statistiques de l'espace conseillers dans le terminal, sans passer par le site
//   npm run stats                                   → Firestore si configuré, sinon fichier local
//   npm run stats -- --url https://ton-site.onrender.com → site en ligne (ADMIN_TOKEN requis)
import { config } from '../config';
import { formaterRapport } from '../services/rapport';
import { lireStatistiques, Statistiques } from '../services/stats';

async function depuisServeur(adresse: string): Promise<Statistiques> {
  if (!config.adminToken) {
    throw new Error('ADMIN_TOKEN manquant : ajoute-le dans server/.env (le même que sur le serveur en ligne).');
  }
  const reponse = await fetch(new URL('/api/stats', adresse), {
    headers: { Authorization: `Bearer ${config.adminToken}` },
  });
  const corps = (await reponse.json()) as { data?: Statistiques; message?: string };
  if (!reponse.ok || !corps.data) {
    throw new Error(corps.message ?? `Réponse inattendue du serveur (HTTP ${reponse.status}).`);
  }
  return corps.data;
}

async function main() {
  const indexUrl = process.argv.indexOf('--url');
  const adresse = indexUrl !== -1 ? process.argv[indexUrl + 1] : undefined;
  if (indexUrl !== -1 && !adresse) throw new Error('Précise l\'adresse après --url.');

  const stats = adresse ? await depuisServeur(adresse) : await lireStatistiques();
  console.log(formaterRapport(stats));
}

main().catch((error) => {
  console.error(`❌ ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});
