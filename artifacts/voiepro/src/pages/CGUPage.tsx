export default function CGUPage() {
  return (
    <div style={{ maxWidth: 800, margin: "0 auto", padding: "3rem 1.5rem" }}>
      <h1 style={{ fontSize: "2rem", fontWeight: 800, marginBottom: "0.5rem" }}>CONDITIONS GÉNÉRALES D'UTILISATION (CGU)</h1>
      <p style={{ color: "var(--text-secondary)", marginBottom: "3rem" }}>Dernière mise à jour : 2 juillet 2026</p>

      <Section title="1. Objet">
        <p>Les présentes Conditions Générales d'Utilisation (CGU) régissent l'accès et l'utilisation de la plateforme VoiePro.</p>
        <p>VoiePro est une plateforme SaaS d'orientation professionnelle permettant aux utilisateurs d'obtenir des recommandations personnalisées de métiers, de formations, d'activités, de statistiques d'employabilité, de tendances du marché, de simulations de carrière et de plans d'action.</p>
        <p>L'utilisation de la plateforme implique l'acceptation pleine et entière des présentes CGU.</p>
      </Section>

      <Section title="2. Accès au service">
        <p>L'accès à VoiePro est réservé aux personnes disposant d'une connexion Internet.</p>
        <p>Certaines fonctionnalités sont accessibles gratuitement tandis que d'autres nécessitent l'achat d'une offre payante.</p>
      </Section>

      <Section title="3. Création d'un compte">
        <p>Pour utiliser certaines fonctionnalités, l'utilisateur doit créer un compte en fournissant des informations exactes et à jour.</p>
        <p>L'utilisateur est responsable de la confidentialité de ses identifiants.</p>
      </Section>

      <Section title="4. Fonctionnement de la plateforme">
        <p>VoiePro propose plusieurs modes d'analyse :</p>
        <ul style={{ paddingLeft: "1.5rem", display: "flex", flexDirection: "column", gap: "0.4rem" }}>
          <li>Questionnaire standard</li>
          <li>Description libre</li>
          <li>Mode hybride</li>
        </ul>
        <p>Les résultats sont établis à partir des informations fournies par l'utilisateur ainsi que des bases de données internes de la plateforme.</p>
        <p>Les recommandations sont fournies à titre informatif et ne constituent ni une garantie d'emploi ni un conseil professionnel personnalisé.</p>
      </Section>

      <Section title="5. Offres disponibles">
        <p><strong>Offre Gratuite</strong></p>
        <ul style={{ paddingLeft: "1.5rem", marginBottom: "1rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
          <li>Un résumé de son profil</li>
          <li>Les trois principaux métiers recommandés</li>
        </ul>
        <p><strong>Pack Métiers</strong></p>
        <ul style={{ paddingLeft: "1.5rem", marginBottom: "1rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
          <li>Les dix meilleurs métiers recommandés</li>
          <li>Les explications détaillées</li>
          <li>Le rapport PDF dédié</li>
        </ul>
        <p><strong>Pack Formations</strong></p>
        <ul style={{ paddingLeft: "1.5rem", marginBottom: "1rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
          <li>Les formations recommandées</li>
          <li>Les activités recommandées</li>
          <li>Le rapport PDF correspondant</li>
        </ul>
        <p><strong>Pack Premium</strong></p>
        <ul style={{ paddingLeft: "1.5rem", marginBottom: "1rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
          <li>L'ensemble des métiers et formations</li>
          <li>Les activités recommandées</li>
          <li>Les salaires selon le pays</li>
          <li>Les statistiques d'employabilité</li>
          <li>Les tendances du marché</li>
          <li>Le simulateur de carrière</li>
          <li>Le plan d'action personnalisé</li>
          <li>Le rapport PDF complet</li>
        </ul>
        <p>Les prix peuvent être affichés dans différentes devises selon le pays de l'utilisateur.</p>
      </Section>

      <Section title="6. Paiement">
        <p>Les paiements sont réalisés via PayPal, prestataire de paiement sécurisé intégré à la plateforme.</p>
        <p>VoiePro ne stocke jamais les informations bancaires des utilisateurs.</p>
        <p>Une fois le paiement validé, les fonctionnalités achetées sont débloquées automatiquement.</p>
      </Section>

      <Section title="7. Propriété intellectuelle">
        <p>Tous les contenus présents sur VoiePro (logo, textes, interface, base de données, rapports, design, algorithmes, illustrations, documents et logiciels) sont protégés par les lois relatives à la propriété intellectuelle.</p>
        <p>Toute reproduction, copie, diffusion ou exploitation sans autorisation écrite est interdite.</p>
      </Section>

      <Section title="8. Obligations de l'utilisateur">
        <p>L'utilisateur s'engage à :</p>
        <ul style={{ paddingLeft: "1.5rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
          <li>Fournir des informations sincères</li>
          <li>Utiliser la plateforme conformément à la loi</li>
          <li>Ne pas tenter de perturber le fonctionnement du service</li>
          <li>Ne pas copier ou revendre les contenus générés</li>
        </ul>
      </Section>

      <Section title="9. Limitation de responsabilité">
        <p>VoiePro fournit des recommandations destinées à accompagner l'utilisateur dans sa réflexion.</p>
        <p>Les résultats ne constituent pas une garantie de réussite professionnelle, d'embauche ou de revenus.</p>
        <p>L'utilisateur demeure seul responsable de ses choix d'études, de carrière et d'investissement personnel.</p>
      </Section>

      <Section title="10. Suspension du compte">
        <p>VoiePro peut suspendre ou supprimer un compte en cas :</p>
        <ul style={{ paddingLeft: "1.5rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
          <li>D'utilisation frauduleuse</li>
          <li>De tentative de piratage</li>
          <li>De violation des présentes CGU</li>
          <li>D'utilisation abusive des services</li>
        </ul>
      </Section>

      <Section title="11. Modification des CGU">
        <p>VoiePro peut modifier les présentes CGU à tout moment. La version la plus récente sera publiée sur le site.</p>
      </Section>

      <Section title="12. Droit applicable">
        <p>Les présentes CGU sont régies par le droit applicable du pays dans lequel l'entité exploitant VoiePro est établie, sous réserve des dispositions impératives applicables aux utilisateurs selon leur lieu de résidence.</p>
      </Section>

      <Section title="13. Contact">
        <p>Pour toute question concernant les présentes CGU :</p>
        <p><strong>Email :</strong> <a href="mailto:genesissaas1@gmail.com" style={{ color: "var(--blue)" }}>genesissaas1@gmail.com</a></p>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: "2.5rem" }}>
      <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "1rem", paddingBottom: "0.5rem", borderBottom: "1px solid var(--border)" }}>{title}</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", color: "var(--text-secondary)", lineHeight: 1.7 }}>
        {children}
      </div>
    </section>
  );
}
