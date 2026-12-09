async function seedDatabase(models) {
  const {
    Bouquet,
    Fleur,
    User,
    BouquetFleur,
    BouquetLike,
    Achat,
    AchatBouquet,
    BrouillonBouquet,
  } = models;

  const fleursInitiales = [
    { nom: "Rose", description: "Rose rouge", prix_unitaire: 2.5 },
    { nom: "Tulipe", description: "Tulipe jaune", prix_unitaire: 1.25 },
    { nom: "Lys", description: "Lys blanc", prix_unitaire: 4.375 },
  ];
  const fleurs = {};
  for (const donneesFleur of fleursInitiales) {
    const [fleur] = await Fleur.findOrCreate({
      where: { nom: donneesFleur.nom },
      defaults: donneesFleur,
    });
    fleurs[fleur.nom] = fleur;
  }

  const bouquetsInitiaux = [
    {
      nom: "Bouquet de roses",
      description: "12 roses rouges",
      prix: 30,
      fleurs: [["Rose", 12]],
    },
    {
      nom: "Bouquet de tulipes",
      description: "20 tulipes jaunes",
      prix: 25,
      fleurs: [["Tulipe", 20]],
    },
    {
      nom: "Bouquet de lys",
      description: "8 lys blancs",
      prix: 35,
      fleurs: [["Lys", 8]],
    },
    {
      nom: "Bouquet mixte",
      description: "6 roses et 6 tulipes",
      prix: 40,
      fleurs: [
        ["Rose", 6],
        ["Tulipe", 6],
      ],
    },
  ];
  const bouquets = {};
  for (const donneesBouquet of bouquetsInitiaux) {
    const [bouquet] = await Bouquet.findOrCreate({
      where: { nom: donneesBouquet.nom },
      defaults: {
        nom: donneesBouquet.nom,
        description: donneesBouquet.description,
        prix: donneesBouquet.prix,
      },
    });
    bouquets[bouquet.nom] = bouquet;

    for (const [nomFleur, quantite] of donneesBouquet.fleurs) {
      await BouquetFleur.findOrCreate({
        where: {
          bouquet_id: bouquet.id,
          fleur_id: fleurs[nomFleur].id,
        },
        defaults: {
          bouquet_id: bouquet.id,
          fleur_id: fleurs[nomFleur].id,
          quantite,
        },
      });
    }
  }

  const [employe] = await User.findOrCreate({
    where: { nom_complet: "Employé Démo" },
    defaults: {
      nom_complet: "Employé Démo",
      mot_de_passe: "tp2-demo",
      login: false,
      role: "employe",
    },
  });
  const [client] = await User.findOrCreate({
    where: { nom_complet: "Client Démo" },
    defaults: {
      nom_complet: "Client Démo",
      mot_de_passe: "tp2-demo",
      login: false,
      role: "client",
    },
  });

  const bouquetAime = bouquets["Bouquet de roses"];
  await BouquetLike.findOrCreate({
    where: { utilisateur_id: client.id, bouquet_id: bouquetAime.id },
    defaults: { utilisateur_id: client.id, bouquet_id: bouquetAime.id },
  });

  const dateAchatTest = "2026-01-15T12:00:00.000Z";
  const [achat] = await Achat.findOrCreate({
    where: { utilisateur_id: client.id, date_transaction: dateAchatTest },
    defaults: {
      utilisateur_id: client.id,
      date_transaction: dateAchatTest,
      total: bouquetAime.prix,
    },
  });
  await AchatBouquet.findOrCreate({
    where: { achat_id: achat.id, bouquet_id: bouquetAime.id },
    defaults: {
      achat_id: achat.id,
      bouquet_id: bouquetAime.id,
      quantite: 1,
      prix_unitaire: bouquetAime.prix,
    },
  });

  await BrouillonBouquet.findOrCreate({
    where: { utilisateur_id: employe.id },
    defaults: {
      utilisateur_id: employe.id,
      nom: "",
      description: "",
      prix: null,
      composition: JSON.stringify([{ fleurId: fleurs.Rose.id, quantite: 3 }]),
      image_data: null,
      image_mime_type: null,
      date_modification: dateAchatTest,
    },
  });
}

module.exports = seedDatabase;
