import { filieresById } from '../catalog';
import { Statistiques } from './stats';

const LARGEUR_BARRE = 20;

function classement(titre: string, valeurs: Record<string, number>, libelle: (cle: string) => string): string[] {
  const lignes = Object.entries(valeurs)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10);
  if (lignes.length === 0) return [titre, '  (pas encore de données)', ''];

  const plusGrand = Math.max(...lignes.map(([, v]) => v));
  const largeurLibelle = Math.max(...lignes.map(([cle]) => libelle(cle).length));
  return [
    titre,
    ...lignes.map(([cle, valeur]) => {
      const barre = '█'.repeat(Math.max(1, Math.round((valeur / plusGrand) * LARGEUR_BARRE)));
      return `  ${libelle(cle).padEnd(largeurLibelle)}  ${barre} ${valeur}`;
    }),
    '',
  ];
}

// Rapport texte des statistiques anonymes, affiché par « npm run stats »
export function formaterRapport(stats: Statistiques): string {
  const nombreAvis = stats.avisPositifs + stats.avisNegatifs;
  const pourcentage = (part: number, total: number) => (total > 0 ? `${Math.round((part / total) * 100)} %` : '—');
  const nomFiliere = (id: string) => filieresById.get(id)?.nom ?? id;
  const depuis = stats.depuis ? new Date(stats.depuis).toLocaleDateString('fr-FR') : '—';

  return [
    'ORIENTEME — STATISTIQUES ANONYMES',
    `Données depuis le ${depuis}`,
    '',
    `  Orientations réalisées       ${stats.orientations}`,
    `  Plans de rentrée demandés    ${stats.choix} (${pourcentage(stats.choix, stats.orientations)} des orientations)`,
    `  Élèves aidés (avis positifs) ${pourcentage(stats.avisPositifs, nombreAvis)} sur ${nombreAvis} avis`,
    '',
    ...classement('Filières les plus recommandées', stats.filieresRecommandees, nomFiliere),
    ...classement('Filières choisies par les élèves', stats.filieresChoisies, nomFiliere),
    ...classement('Séries du BAC', stats.parSerie, (s) => s),
    ...classement('Domaines d\'intérêt', stats.parDomaine, (d) => d),
  ].join('\n');
}
