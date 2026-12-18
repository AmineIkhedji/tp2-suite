import CarteBouquet from "./CarteBouquet";

function Page({
  bouquets,
  onLike,
  onAfficherLikes,
  onAcheter,
  peutGererBouquets,
  onModifierBouquet,
  onSupprimerBouquet,
  utilisateur,
  peutLiker,
  achatConfirme,
}) {
  return (
    <main className="container my-4">
      {achatConfirme && (
        <div className="alert alert-success" role="status">
          Achat confirmé le{" "}
          {new Date(achatConfirme.dateTransaction).toLocaleString("fr-FR")} —{" "}
          {achatConfirme.total.toFixed(2)} DA.
        </div>
      )}
      <h1 className="mb-1">Nos bouquets</h1>
      <p className="text-muted mb-4">
        {utilisateur
          ? "Choisissez un bouquet et mettez un like sur vos préférés."
          : "Connectez-vous pour liker vos bouquets préférés."}
      </p>

      <div className="row">
        {bouquets.map((b) => (
          <CarteBouquet
            key={b.id}
            bouquet={b}
            onLike={onLike}
            onAfficherLikes={onAfficherLikes}
            onAcheter={onAcheter}
            peutLiker={peutLiker}
            peutGerer={peutGererBouquets}
            onModifier={() => onModifierBouquet(b)}
            onSupprimer={() => onSupprimerBouquet(b.id)}
          />
        ))}
      </div>
    </main>
  );
}

export default Page;