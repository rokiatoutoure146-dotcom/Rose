import { CLOTHING_SIZES, SHOE_SIZES, UNIQUE_SIZE } from './catalog'
import type {
  Banner,
  Category,
  Order,
  Product,
  ProductColor,
  PromoCode,
  Review,
  Settings,
  SizeType,
  State,
  User,
  Variant,
} from './types'

const C = {
  fuchsia: { name: 'Fuchsia', hex: '#F72585' },
  violet: { name: 'Violet', hex: '#5421A8' },
  ciel: { name: 'Bleu ciel', hex: '#87CEFA' },
  rose: { name: 'Rose clair', hex: '#F5A6D4' },
  blanc: { name: 'Blanc', hex: '#FFFFFF' },
  noir: { name: 'Noir', hex: '#24212A' },
  lilas: { name: 'Lilas', hex: '#B39DDB' },
  beige: { name: 'Beige', hex: '#D8C3A5' },
  jean: { name: 'Bleu jean', hex: '#4A6FA5' },
  dore: { name: 'Doré', hex: '#D4AF37' },
  marron: { name: 'Marron', hex: '#7B5134' },
} satisfies Record<string, ProductColor>

function variants(colors: ProductColor[], sizes: string[], seed: number, empty = false): Variant[] {
  const out: Variant[] = []
  colors.forEach((c, i) =>
    sizes.forEach((s, j) => {
      const stock = empty ? 0 : (seed * 7 + i * 5 + j * 3) % 9
      out.push({ color: c.name, size: s, stock })
    }),
  )
  return out
}

type Def = {
  id: string
  ref: string
  name: string
  description: string
  details: string[]
  price: number
  salePrice?: number
  categories: string[]
  audience: string[]
  mannequin?: Product['mannequin']
  colorImages?: Record<string, string[]>
  images: string[]
  colors: ProductColor[]
  sizeType: SizeType
  sizes?: string[]
  flags?: Partial<Pick<Product, 'isNew' | 'trending' | 'coupDeCoeur'>>
  sold: number
  date: string
  soldOut?: boolean
}

const img = (name: string) => `/images/products/${name}.jpg`

const defs: Def[] = [
  {
    id: 'p01',
    ref: 'VST-RB-001',
    name: 'Robe satin Éclat',
    description:
      "Une robe longue en satin fluide aux fines bretelles, pensée pour vos soirées et cérémonies. Sa coupe près du corps s'évase délicatement pour un mouvement élégant.",
    details: ['Satin polyester premium', 'Doublure intérieure', 'Fermeture invisible au dos', 'Lavage délicat à 30°C'],
    price: 35000,
    salePrice: 28000,
    categories: ['robes'],
    audience: ['femme'],
    images: [img('robe-satin-fuchsia'), img('robe-satin-fuchsia-2')],
    colors: [C.fuchsia, C.violet],
    sizeType: 'vetement',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    flags: { isNew: true, trending: true, coupDeCoeur: true },
    sold: 48,
    date: '2026-12-20',
  },
  {
    id: 'p02',
    ref: 'VST-RB-002',
    name: 'Robe midi fleurie Jardin',
    description: 'Robe portefeuille mi-longue imprimée de petites fleurs, légère et lumineuse pour toutes vos journées.',
    details: ['Viscose respirante', 'Ceinture à nouer', 'Manches courtes', 'Lavage à 30°C'],
    price: 22000,
    categories: ['robes'],
    audience: ['femme'],
    images: [img('robe-midi-fleurie')],
    colors: [C.blanc, C.rose],
    sizeType: 'vetement',
    sizes: ['S', 'M', 'L', 'XL'],
    flags: { isNew: true },
    sold: 31,
    date: '2026-12-18',
  },
  {
    id: 'p03',
    ref: 'VST-EN-003',
    name: 'Ensemble tailleur Lilas',
    description: 'Blazer oversize et pantalon large assortis. Un ensemble moderne et affirmé pour le bureau comme pour les sorties.',
    details: ['Crêpe stretch', 'Blazer doublé', 'Pantalon taille haute', 'Nettoyage à sec conseillé'],
    price: 45000,
    categories: ['ensembles'],
    audience: ['femme'],
    images: [img('ensemble-tailleur-lilas')],
    colors: [C.lilas, C.noir],
    sizeType: 'vetement',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    flags: { trending: true },
    sold: 22,
    date: '2026-12-10',
  },
  {
    id: 'p04',
    ref: 'VST-TS-004',
    name: 'T-shirt oversize VESTA',
    description: 'Le basique incontournable en coton épais, brodé du V signature VESTA. Coupe ample et confortable.',
    details: ['100 % coton 220 g/m²', 'Broderie poitrine', 'Coupe oversize', 'Lavage à 40°C'],
    price: 9500,
    categories: ['t-shirts'],
    audience: ['femme', 'homme'],
    images: [img('tshirt-oversize-blanc')],
    colors: [C.blanc, C.noir, C.rose],
    sizeType: 'vetement',
    sizes: CLOTHING_SIZES,
    sold: 96,
    date: '2026-11-02',
  },
  {
    id: 'p05',
    ref: 'VST-CH-005',
    name: 'Chemise en lin Ciel',
    description: 'Chemise en lin naturel, légère et respirante, idéale pour la chaleur de Bamako avec une allure soignée.',
    details: ['100 % lin', 'Col classique', 'Boutons nacrés', 'Lavage à 30°C'],
    price: 18500,
    salePrice: 15000,
    categories: ['chemises'],
    audience: ['homme'],
    images: [img('chemise-lin-bleu')],
    colors: [C.ciel, C.blanc],
    sizeType: 'vetement',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    sold: 40,
    date: '2026-11-20',
  },
  {
    id: 'p06',
    ref: 'VST-PA-006',
    name: 'Pantalon large taille haute',
    description: 'Pantalon fluide à jambes larges qui allonge la silhouette. Se porte aussi bien avec des baskets que des talons.',
    details: ['Polyester recyclé', 'Plis marqués', 'Poches latérales', 'Lavage à 30°C'],
    price: 19000,
    categories: ['pantalons'],
    audience: ['femme'],
    images: [img('pantalon-large-beige')],
    colors: [C.beige, C.noir],
    sizeType: 'vetement',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    sold: 27,
    date: '2026-10-28',
  },
  {
    id: 'p07',
    ref: 'VST-JU-007',
    name: 'Jupe plissée poudrée',
    description: 'Jupe midi plissée au tombé aérien, taille élastiquée pour un confort absolu.',
    details: ['Mousseline plissée', 'Taille élastique', 'Doublure courte', 'Lavage délicat'],
    price: 16500,
    categories: ['jupes'],
    audience: ['femme'],
    images: [img('jupe-plissee-rose')],
    colors: [C.rose, C.lilas],
    sizeType: 'vetement',
    sizes: ['XS', 'S', 'M', 'L'],
    flags: { isNew: true },
    sold: 18,
    date: '2026-12-22',
  },
  {
    id: 'p08',
    ref: 'VST-VE-008',
    name: 'Veste en jean classique',
    description: 'La veste en denim intemporelle, coupe droite et finitions surpiquées. Un essentiel de la garde-robe.',
    details: ['Denim 100 % coton', 'Boutons métalliques', '4 poches', 'Lavage à 30°C sur l’envers'],
    price: 27000,
    salePrice: 22500,
    categories: ['vestes'],
    audience: ['homme'],
    images: [img('veste-jean-homme')],
    colors: [C.jean],
    sizeType: 'vetement',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    sold: 35,
    date: '2026-10-15',
  },
  {
    id: 'p09',
    ref: 'VST-CS-009',
    name: 'Escarpins daim Fuchsia',
    description: 'Escarpins à bout pointu en suédine douce, talon de 8 cm. La touche audacieuse de vos tenues.',
    details: ['Suédine premium', 'Talon 8 cm', 'Semelle intérieure rembourrée', 'Fabriqués avec soin'],
    price: 32000,
    categories: ['chaussures'],
    audience: ['femme'],
    images: [img('escarpins-fuchsia')],
    colors: [C.fuchsia, C.noir],
    sizeType: 'pointure',
    sizes: ['36', '37', '38', '39', '40', '41'],
    flags: { trending: true, coupDeCoeur: true },
    sold: 29,
    date: '2026-12-05',
  },
  {
    id: 'p10',
    ref: 'VST-CS-010',
    name: 'Baskets cuir blanc',
    description: 'Baskets minimalistes en cuir lisse, semelle confortable cousue. Elles s’accordent avec tout.',
    details: ['Cuir pleine fleur', 'Semelle caoutchouc', 'Doublure respirante', 'Unisexe'],
    price: 29000,
    categories: ['chaussures'],
    audience: ['femme', 'homme'],
    images: [img('baskets-cuir-blanc'), img('baskets-cuir-blanc-2')],
    colors: [C.blanc],
    sizeType: 'pointure',
    sizes: SHOE_SIZES.slice(1),
    sold: 61,
    date: '2026-09-30',
  },
  {
    id: 'p11',
    ref: 'VST-SA-011',
    name: 'Sac cuir Iris',
    description: 'Sac à main structuré à poignée, fermoir doré et doublure satinée rose. Spacieux et raffiné.',
    details: ['Cuir grainé', 'Bandoulière amovible', 'Doublure satin', 'Dimensions 28 × 20 × 12 cm'],
    price: 42000,
    salePrice: 36000,
    categories: ['sacs'],
    audience: ['femme'],
    images: [img('sac-cuir-violet'), img('sac-cuir-violet-2')],
    colors: [C.violet, C.noir],
    sizeType: 'unique',
    flags: { trending: true, coupDeCoeur: true },
    sold: 33,
    date: '2026-12-01',
  },
  {
    id: 'p12',
    ref: 'VST-BJ-012',
    name: 'Collier doré pendentif rose',
    description: 'Fine chaîne dorée ornée d’une pierre rose délicate. Le bijou du quotidien qui illumine le cou.',
    details: ['Laiton doré à l’or fin', 'Longueur 45 cm', 'Fermoir mousqueton', 'Livré dans son écrin'],
    price: 14000,
    categories: ['bijoux'],
    audience: ['femme'],
    images: [img('collier-dore')],
    colors: [C.dore],
    sizeType: 'unique',
    flags: { isNew: true },
    sold: 44,
    date: '2026-12-15',
  },
  {
    id: 'p13',
    ref: 'VST-MO-013',
    name: 'Montre dorée classique',
    description: 'Montre élégante au cadran blanc et boîtier doré, bracelet en cuir. Un classique à offrir ou à s’offrir.',
    details: ['Mouvement quartz', 'Étanche 3 ATM', 'Bracelet cuir', 'Garantie 1 an'],
    price: 38000,
    categories: ['montres'],
    audience: ['femme', 'homme'],
    images: [img('montre-doree')],
    colors: [C.marron, C.noir],
    sizeType: 'unique',
    sold: 19,
    date: '2026-08-12',
  },
  {
    id: 'p14',
    ref: 'VST-AC-014',
    name: 'Lunettes de soleil Œil-de-chat',
    description: 'Monture œil-de-chat oversize et verres dégradés. Protection UV400 pour un style rétro chic.',
    details: ['Protection UV400', 'Monture acétate', 'Étui inclus', 'Unisexe'],
    price: 12000,
    salePrice: 9000,
    categories: ['accessoires'],
    audience: ['femme', 'homme'],
    images: [img('lunettes-soleil')],
    colors: [C.noir],
    sizeType: 'unique',
    sold: 52,
    date: '2026-10-05',
  },
  {
    id: 'p15',
    ref: 'VST-RB-015',
    name: 'Robe de fête en tulle',
    description: 'Robe princesse en tulle léger avec nœud satiné à la taille, pour les anniversaires et cérémonies des petites.',
    details: ['Tulle doux', 'Doublure coton', 'Nœud satin', 'Tailles enfant XS (4 ans) à M (10 ans)'],
    price: 17500,
    categories: ['robes'],
    audience: ['enfant'],
    images: [img('robe-enfant-tulle')],
    colors: [C.rose],
    sizeType: 'vetement',
    sizes: ['XS', 'S', 'M'],
    flags: { isNew: true },
    sold: 14,
    date: '2026-12-12',
  },
  {
    id: 'p16',
    ref: 'VST-EN-016',
    name: 'Ensemble garçon chemise & short',
    description: 'Chemisette bleu ciel et short assorti, un ensemble frais et chic pour les garçons.',
    details: ['Coton léger', 'Short à taille élastique', 'Tailles enfant XS (4 ans) à M (10 ans)', 'Lavage à 30°C'],
    price: 14500,
    salePrice: 12000,
    categories: ['ensembles'],
    audience: ['enfant'],
    images: [img('ensemble-enfant-garcon')],
    colors: [C.ciel],
    sizeType: 'vetement',
    sizes: ['XS', 'S', 'M'],
    sold: 12,
    date: '2026-11-08',
  },
  {
    id: 'p17',
    ref: 'VST-BJ-017',
    name: 'Boucles d’oreilles perles',
    description: 'Pendants dorés ornés de perles nacrées. Une élégance discrète, du jour au soir.',
    details: ['Laiton doré', 'Perles d’imitation nacrées', 'Hypoallergénique', 'Livrées dans leur écrin'],
    price: 11000,
    categories: ['bijoux'],
    audience: ['femme'],
    images: [img('boucles-perles')],
    colors: [C.dore],
    sizeType: 'unique',
    flags: { coupDeCoeur: true },
    sold: 38,
    date: '2026-11-25',
  },
  {
    id: 'p18',
    ref: 'VST-EN-018',
    name: 'Grand boubou bazin riche',
    description: 'Grand boubou en bazin riche teint à la main et finement brodé. L’élégance malienne dans toute sa splendeur.',
    details: ['Bazin riche premium', 'Broderie artisanale', 'Pantalon assorti inclus', 'Nettoyage à sec conseillé'],
    price: 65000,
    categories: ['ensembles'],
    audience: ['homme'],
    images: [img('boubou-bazin')],
    colors: [C.violet, C.ciel],
    sizeType: 'vetement',
    sizes: ['M', 'L', 'XL', 'XXL'],
    flags: { trending: true, coupDeCoeur: true },
    sold: 21,
    date: '2026-12-24',
  },
  {
    id: 'p19',
    ref: 'VST-CS-019',
    name: 'Sandales plates dorées',
    description: 'Sandales à brides fines en cuir métallisé, légères et lumineuses pour toutes vos sorties.',
    details: ['Cuir métallisé', 'Semelle souple', 'Boucle réglable', 'Fabriquées avec soin'],
    price: 15500,
    categories: ['chaussures'],
    audience: ['femme'],
    images: [img('sandales-dorees')],
    colors: [C.dore],
    sizeType: 'pointure',
    sizes: ['36', '37', '38', '39', '40', '41'],
    flags: { isNew: true },
    sold: 25,
    date: '2026-12-19',
  },
]

const COLOR_IMAGES: Record<string, Record<string, string[]>> = {
  p01: { Fuchsia: [img('robe-satin-fuchsia'), img('robe-satin-fuchsia-2')] },
  p02: { 'Rose clair': [img('robe-midi-fleurie')] },
  p03: { Lilas: [img('ensemble-tailleur-lilas')] },
  p04: { Blanc: [img('tshirt-oversize-blanc')] },
  p05: { 'Bleu ciel': [img('chemise-lin-bleu')] },
  p06: { Beige: [img('pantalon-large-beige')] },
  p07: { 'Rose clair': [img('jupe-plissee-rose')] },
  p08: { 'Bleu jean': [img('veste-jean-homme')] },
  p09: { Fuchsia: [img('escarpins-fuchsia')] },
  p10: { Blanc: [img('baskets-cuir-blanc'), img('baskets-cuir-blanc-2')] },
  p11: { Violet: [img('sac-cuir-violet'), img('sac-cuir-violet-2')] },
  p12: { 'Doré': [img('collier-dore')] },
  p13: { Marron: [img('montre-doree')] },
  p14: { Noir: [img('lunettes-soleil')] },
  p15: { 'Rose clair': [img('robe-enfant-tulle')] },
  p16: { 'Bleu ciel': ['/images/mannequins/mannequin-enfant-ensemble.jpg', img('ensemble-enfant-garcon')] },
  p17: { 'Doré': [img('boucles-perles')] },
  p18: { Violet: [img('boubou-bazin')] },
  p19: { 'Doré': [img('sandales-dorees')] },
}

const MANNEQUIN: Record<string, Product['mannequin']> = {
  p01: [{ section: 'femmes', slot: 'dress', order: 1 }],
  p02: [{ section: 'femmes', slot: 'dress', order: 2 }],
  p03: [{ section: 'femmes', slot: 'dress', order: 3 }],
  p04: [
    { section: 'hommes', slot: 'top', order: 3 },
    { section: 'femmes', slot: 'top', order: 5 },
  ],
  p05: [{ section: 'hommes', slot: 'top', order: 1 }],
  p06: [{ section: 'femmes', slot: 'bottom', order: 1 }],
  p07: [{ section: 'femmes', slot: 'bottom', order: 2 }],
  p08: [{ section: 'hommes', slot: 'top', order: 2 }],
  p09: [{ section: 'femmes', slot: 'shoes', order: 1 }],
  p10: [
    { section: 'hommes', slot: 'shoes', order: 1 },
    { section: 'femmes', slot: 'shoes', order: 3 },
    { section: 'enfants', slot: 'shoes', order: 1 },
  ],
  p11: [{ section: 'femmes', slot: 'bag', order: 1 }],
  p12: [{ section: 'femmes', slot: 'jewelry', order: 1 }],
  p13: [
    { section: 'hommes', slot: 'accessory', order: 1 },
    { section: 'femmes', slot: 'accessory', order: 1 },
  ],
  p14: [
    { section: 'hommes', slot: 'accessory', order: 2 },
    { section: 'femmes', slot: 'accessory', order: 2 },
    { section: 'enfants', slot: 'accessory', order: 1 },
  ],
  p15: [{ section: 'enfants', slot: 'dress', order: 1 }],
  p16: [{ section: 'enfants', slot: 'dress', order: 2 }],
  p17: [{ section: 'femmes', slot: 'jewelry', order: 2 }],
  p18: [{ section: 'hommes', slot: 'dress', order: 1 }],
  p19: [{ section: 'femmes', slot: 'shoes', order: 2 }],
}

export const seedProducts: Product[] = defs.map((d, i) => ({
  id: d.id,
  ref: d.ref,
  name: d.name,
  description: d.description,
  details: d.details,
  price: d.price,
  salePrice: d.salePrice ?? null,
  categories: d.categories,
  audience: d.audience,
  mannequin: d.mannequin ?? MANNEQUIN[d.id] ?? [],
  images: d.images,
  colors: d.colors.map((c) => ({ ...c, images: (d.colorImages ?? COLOR_IMAGES[d.id])?.[c.name] })),
  sizeType: d.sizeType,
  variants: variants(d.colors, d.sizeType === 'unique' ? [UNIQUE_SIZE] : (d.sizes ?? []), i + 1, d.soldOut).map(
    (v) => (d.sizeType === 'unique' && v.stock === 0 ? { ...v, stock: 4 } : v),
  ),
  published: true,
  isNew: d.flags?.isNew ?? false,
  trending: d.flags?.trending ?? false,
  coupDeCoeur: d.flags?.coupDeCoeur ?? false,
  sold: d.sold,
  createdAt: `${d.date}T10:00:00.000Z`,
}))

export const seedCategories: Category[] = [
  { slug: 'femme', name: 'Femme', group: 'audience', image: img('robe-satin-fuchsia'), visible: true },
  { slug: 'homme', name: 'Homme', group: 'audience', image: img('chemise-lin-bleu'), visible: true },
  { slug: 'enfant', name: 'Enfant', group: 'audience', image: img('robe-enfant-tulle'), visible: true },
  { slug: 'robes', name: 'Robes', group: 'vetements', image: img('robe-midi-fleurie'), visible: true },
  { slug: 'ensembles', name: 'Ensembles', group: 'vetements', image: img('ensemble-tailleur-lilas'), visible: true },
  { slug: 't-shirts', name: 'T-shirts', group: 'vetements', image: img('tshirt-oversize-blanc'), visible: true },
  { slug: 'chemises', name: 'Chemises', group: 'vetements', image: img('chemise-lin-bleu'), visible: true },
  { slug: 'pantalons', name: 'Pantalons', group: 'vetements', image: img('pantalon-large-beige'), visible: true },
  { slug: 'jupes', name: 'Jupes', group: 'vetements', image: img('jupe-plissee-rose'), visible: true },
  { slug: 'vestes', name: 'Vestes', group: 'vetements', image: img('veste-jean-homme'), visible: true },
  { slug: 'chaussures', name: 'Chaussures', group: 'chaussures', image: img('escarpins-fuchsia'), visible: true },
  { slug: 'sacs', name: 'Sacs', group: 'accessoires', image: img('sac-cuir-violet'), visible: true },
  { slug: 'bijoux', name: 'Bijoux', group: 'accessoires', image: img('collier-dore'), visible: true },
  { slug: 'montres', name: 'Montres', group: 'accessoires', image: img('montre-doree'), visible: true },
  { slug: 'accessoires', name: 'Accessoires', group: 'accessoires', image: img('lunettes-soleil'), visible: true },
]

export const seedBanners: Banner[] = [
  {
    id: 'b1',
    title: 'Nouvelle collection Éclat',
    subtitle: 'Satin, couleurs vibrantes et silhouettes fluides pour briller en toute occasion.',
    image: '/images/banners/hero.jpg',
    ctaLabel: 'Découvrir',
    link: '/boutique?filtre=nouveautes',
    active: true,
  },
  {
    id: 'b2',
    title: 'Accessoires jusqu’à −25 %',
    subtitle: 'Sacs, bijoux et lunettes : la touche finale qui change tout.',
    image: '/images/banners/accessoires.jpg',
    ctaLabel: 'Découvrir',
    link: '/boutique?categorie=accessoires&promo=1',
    active: true,
  },
  {
    id: 'b3',
    title: 'L’élégance au masculin',
    subtitle: 'Lin, denim et bazin riche : une sélection pensée pour lui.',
    image: '/images/banners/homme.jpg',
    ctaLabel: 'Découvrir',
    link: '/categorie/homme',
    active: true,
  },
]

export const seedPromos: PromoCode[] = [
  { code: 'BIENVENUE10', type: 'percent', value: 10, minAmount: 0, active: true, description: '−10 % sur votre commande' },
  { code: 'VESTA5000', type: 'fixed', value: 5000, minAmount: 30000, active: true, description: '−5 000 FCFA dès 30 000 FCFA' },
]

export const seedReviews: Review[] = [
  { id: 'r1', productId: 'p01', author: 'Fatoumata K.', rating: 5, comment: 'Magnifique robe, le satin est de très belle qualité. Livrée en 48 h à Bamako !', approved: true, createdAt: '2026-12-23T09:00:00.000Z' },
  { id: 'r2', productId: 'p01', author: 'Mariam D.', rating: 4, comment: 'Très jolie couleur, taille un peu petit, prenez une taille au-dessus.', approved: true, createdAt: '2026-12-24T12:00:00.000Z' },
  { id: 'r3', productId: 'p11', author: 'Awa S.', rating: 5, comment: 'Le sac est encore plus beau en vrai. Je recommande VESTA.', approved: true, createdAt: '2026-12-20T15:00:00.000Z' },
  { id: 'r4', productId: 'p18', author: 'Moussa T.', rating: 5, comment: 'Bazin de grande qualité, broderie impeccable.', approved: true, createdAt: '2026-12-26T18:00:00.000Z' },
  { id: 'r5', productId: 'p10', author: 'Ibrahim C.', rating: 3, comment: 'Bonnes baskets, mais j’aurais aimé une autre couleur.', approved: false, createdAt: '2026-12-27T08:00:00.000Z' },
]

const legal = {
  cgv: 'Les présentes conditions générales de vente régissent les commandes passées sur l’application VESTA. Les prix sont indiqués en FCFA, toutes taxes comprises. La commande est enregistrée dès sa confirmation et le règlement s’effectue à la livraison ou au retrait en boutique. VESTA se réserve le droit d’annuler toute commande en cas de rupture de stock, après en avoir informé le client.',
  privacy: 'Les informations saisies (nom, téléphone, e-mail, adresse) servent uniquement au traitement et à la livraison de vos commandes. Dans cette version, elles sont enregistrées localement sur votre appareil et ne sont pas transmises à un serveur. Vous pouvez les supprimer à tout moment depuis votre espace client ou en effaçant les données de votre navigateur.',
  returns: 'Vous disposez de 7 jours après réception pour échanger un article non porté, non lavé et dans son emballage d’origine. Les bijoux et sous-vêtements ne sont ni repris ni échangés pour des raisons d’hygiène. Contactez-nous par WhatsApp pour organiser l’échange.',
  deliveryInfo: 'Nous livrons à Bamako et dans ses environs. Livraison standard en 24 à 72 h, livraison express le jour même pour les commandes passées avant 14 h. Le retrait en boutique est gratuit. Le règlement s’effectue à la réception de la commande.',
}

export const seedSettings: Settings = {
  shopName: 'VESTA',
  logo: '/images/vesta-logo-sm.jpg',
  phone: '+223 73 46 36 08',
  whatsapp: '22373463608',
  email: 'rokiatoutoure146@gmail.com',
  address: 'ACI 2000, Bamako, Mali',
  description:
    'VESTA est votre boutique de mode à Bamako : vêtements, chaussures, sacs, bijoux et accessoires pour femmes, hommes et enfants. Mode, style et élégance.',
  currency: 'FCFA',
  delivery: {
    standard: { enabled: true, price: 1500, delay: '24 à 72 h' },
    express: { enabled: true, price: 3000, delay: 'Le jour même' },
    retrait: { enabled: true, price: 0, delay: 'Dès confirmation' },
  },
  zones: ['Bamako — Commune I à VI', 'Kati', 'Kalaban Coro', 'Sénou'],
  hours: 'Lundi – Samedi : 9 h – 20 h · Dimanche : 14 h – 19 h',
  ...legal,
  socials: {
    facebook: 'https://facebook.com',
    instagram: 'https://instagram.com',
    tiktok: 'https://tiktok.com',
  },
  adminEmail: 'admin@vesta.ml',
  adminPasswordHash: 'f452b26567b0a3d82bd29b6a97cd6ebef7c1cd35864c5565e0caee9fad2f8a68',
}

export const seedUsers: User[] = [
  {
    id: 'u1',
    fullName: 'Aminata Traoré',
    email: 'aminata@exemple.ml',
    phone: '+223 76 12 34 56',
    city: 'Bamako',
    quarter: 'Hamdallaye ACI',
    address: 'Rue 412, porte 25',
    passwordHash: 'e9f785435cb0f8655997dae0677e941471b99efac38e5c1b6f54b15297677a5d',
    createdAt: '2026-11-15T10:00:00.000Z',
  },
  {
    id: 'u2',
    fullName: 'Seydou Keïta',
    email: 'seydou@exemple.ml',
    phone: '+223 66 45 78 90',
    city: 'Bamako',
    quarter: 'Badalabougou',
    address: 'Près du marché',
    passwordHash: 'e9f785435cb0f8655997dae0677e941471b99efac38e5c1b6f54b15297677a5d',
    createdAt: '2026-12-02T10:00:00.000Z',
  },
]

const aminata = {
  fullName: 'Aminata Traoré',
  phone: '+223 76 12 34 56',
  email: 'aminata@exemple.ml',
  city: 'Bamako',
  quarter: 'Hamdallaye ACI',
  address: 'Rue 412, porte 25',
  notes: '',
}
const seydou = {
  fullName: 'Seydou Keïta',
  phone: '+223 66 45 78 90',
  email: 'seydou@exemple.ml',
  city: 'Bamako',
  quarter: 'Badalabougou',
  address: 'Près du marché',
  notes: 'Appeler avant de passer',
}

function item(id: string, color: string, size: string, qty: number) {
  const p = seedProducts.find((x) => x.id === id)!
  const unit = p.salePrice ?? p.price
  return {
    productId: id,
    name: p.name,
    ref: p.ref,
    image: p.images[0],
    color,
    size,
    sizeType: p.sizeType,
    qty,
    unitPrice: unit,
  }
}

function order(
  id: string,
  date: string,
  userId: string,
  customer: typeof aminata,
  items: ReturnType<typeof item>[],
  method: Order['deliveryMethod'],
  statuses: Order['status'][],
): Order {
  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.qty, 0)
  const fee = seedSettings.delivery[method].price
  return {
    id,
    createdAt: date,
    userId,
    customer,
    items,
    subtotal,
    deliveryMethod: method,
    deliveryFee: fee,
    discount: 0,
    promoCode: null,
    total: subtotal + fee,
    status: statuses[statuses.length - 1],
    history: statuses.map((s, i) => ({ status: s, date: new Date(new Date(date).getTime() + i * 6 * 3600000).toISOString() })),
  }
}

export const seedOrders: Order[] = [
  order('VST-261218-K7QD', '2026-12-18T11:20:00.000Z', 'u1', aminata, [item('p01', 'Fuchsia', 'M', 1), item('p12', 'Doré', 'TU', 1)], 'standard', ['en_attente', 'confirmee', 'en_preparation', 'expediee', 'livree']),
  order('VST-261222-M3TA', '2026-12-22T16:05:00.000Z', 'u2', seydou, [item('p18', 'Violet', 'L', 1), item('p10', 'Blanc', '42', 1)], 'express', ['en_attente', 'confirmee', 'en_preparation', 'expediee']),
  order('VST-261226-B8XN', '2026-12-26T09:40:00.000Z', 'u1', aminata, [item('p11', 'Violet', 'TU', 1)], 'retrait', ['en_attente', 'confirmee', 'en_preparation']),
  order('VST-261228-R2WF', '2026-12-28T19:15:00.000Z', 'u2', seydou, [item('p05', 'Bleu ciel', 'L', 2), item('p14', 'Noir', 'TU', 1)], 'standard', ['en_attente']),
]

export function createSeedState(): State {
  return {
    products: seedProducts,
    categories: seedCategories,
    banners: seedBanners,
    promos: seedPromos,
    reviews: seedReviews,
    settings: seedSettings,
    orders: seedOrders,
    users: seedUsers,
    cart: [],
    cartPromo: null,
    favorites: [],
    session: { userId: null, admin: false },
  }
}
