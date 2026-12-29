export interface VehicleModelOption {
  model: string;
  popularVariants?: string[];
  typicalYears?: string;
}

export interface VehicleBrandOption {
  brand: string;
  origin: string;
  models: VehicleModelOption[];
}

/**
 * Curated Sri Lankan vehicle catalog for the Brand -> Model -> Chassis tile selector.
 * Matches Sri Lanka's most common passenger cars, hybrids, kei cars, and vans.
 */
export const SRI_LANKA_VEHICLE_CATALOG: VehicleBrandOption[] = [
  {
    brand: 'Toyota',
    origin: 'Japan',
    models: [
      { model: 'Aqua', popularVariants: ['NHP10 (2011–2021)', 'MXPK11 (2021+)'], typicalYears: '2012–2024' },
      { model: 'Prius', popularVariants: ['ZVW30 (2009–2015)', 'ZVW50 / ZVW51 (2016–2022)'], typicalYears: '2010–2023' },
      { model: 'Axio', popularVariants: ['NKE165 Hybrid', 'NZE161 Petrol', 'NZE141'], typicalYears: '2007–2021' },
      { model: 'Premio', popularVariants: ['NZT260 (1.5L)', 'ZRT260 (1.8L)'], typicalYears: '2007–2021' },
      { model: 'Allion', popularVariants: ['NZT260 (1.5L)', 'ZRT260 (1.8L)'], typicalYears: '2007–2021' },
      { model: 'Vitz', popularVariants: ['KSP130 (1.0L)', 'NSP130 (1.3L)', 'XP90'], typicalYears: '2006–2020' },
      { model: 'Corolla Fielder', popularVariants: ['NKE165 Hybrid', 'NZE161'], typicalYears: '2012–2021' },
      { model: 'Raize', popularVariants: ['A200A 1.0T', 'A210A 4WD', 'Hybrid'], typicalYears: '2019–2025' },
      { model: 'C-HR', popularVariants: ['NGX50 1.2T', 'ZYX10 Hybrid'], typicalYears: '2016–2023' },
      { model: 'Yaris', popularVariants: ['XP90', 'XP130', 'Yaris Cross'], typicalYears: '2007–2024' },
      { model: 'Hilux', popularVariants: ['GUN125 / Revo', 'KUN25 / Vigo'], typicalYears: '2008–2024' },
      { model: 'KDH / HiAce', popularVariants: ['KDH200 / 201', 'TRH200'], typicalYears: '2005–2022' },
      { model: 'Land Cruiser Prado', popularVariants: ['TRJ150', 'GDJ150', 'KDJ120'], typicalYears: '2006–2024' },
    ],
  },
  {
    brand: 'Honda',
    origin: 'Japan',
    models: [
      { model: 'Vezel', popularVariants: ['RU3 Hybrid (2013–2021)', 'RU1 Petrol', 'RV5 e:HEV (2021+)'], typicalYears: '2013–2025' },
      { model: 'Fit', popularVariants: ['GP5 Hybrid (2013–2020)', 'GP1 Hybrid', 'GK3 Petrol'], typicalYears: '2010–2022' },
      { model: 'Civic', popularVariants: ['FC1 1.0T / 1.5T', 'FK7', 'FD1 / FD4'], typicalYears: '2006–2023' },
      { model: 'Grace', popularVariants: ['GM4 Hybrid (2014–2020)', 'GM6 Petrol'], typicalYears: '2014–2020' },
      { model: 'Insight', popularVariants: ['ZE2 (2009–2014)', 'ZE4 (2018+)'], typicalYears: '2009–2021' },
      { model: 'CR-V', popularVariants: ['RW1 / RW2 1.5T', 'RM1 / RM4'], typicalYears: '2012–2024' },
      { model: 'City', popularVariants: ['GM6 (2014–2020)', 'GN2 (2020+)'], typicalYears: '2014–2024' },
      { model: 'N-Box / N-WGN', popularVariants: ['JF3 / JF4', 'JH1 / JH3'], typicalYears: '2013–2024' },
    ],
  },
  {
    brand: 'Suzuki',
    origin: 'Japan / India',
    models: [
      { model: 'Wagon R', popularVariants: ['MH55S Hybrid (2017+)', 'MH34S / MH44S Stingray'], typicalYears: '2013–2025' },
      { model: 'Alto', popularVariants: ['HA36S Japan', 'Alto 800 India', 'K10'], typicalYears: '2010–2024' },
      { model: 'Swift', popularVariants: ['ZC83S / ZC53S Hybrid', 'ZC72S', 'RS Turbo'], typicalYears: '2011–2024' },
      { model: 'Spacia', popularVariants: ['MK53S Hybrid', 'MK42S'], typicalYears: '2015–2024' },
      { model: 'Hustler', popularVariants: ['MR52S / MR92S Hybrid', 'MR31S / MR41S'], typicalYears: '2014–2024' },
      { model: 'Every', popularVariants: ['DA17V / DA17W', 'DA64V'], typicalYears: '2012–2024' },
      { model: 'Baleno', popularVariants: ['WB32S / WB42S'], typicalYears: '2016–2023' },
      { model: 'Celerio', popularVariants: ['Auto / Manual'], typicalYears: '2014–2022' },
    ],
  },
  {
    brand: 'Nissan',
    origin: 'Japan',
    models: [
      { model: 'Leaf', popularVariants: ['ZE0 / AZE0 (24–30 kWh)', 'ZE1 (40 kWh)'], typicalYears: '2011–2023' },
      { model: 'X-Trail', popularVariants: ['T32 / NT32 Hybrid', 'T31'], typicalYears: '2010–2022' },
      { model: 'Dayz', popularVariants: ['B43W (2019+)', 'B21W (2013–2019)'], typicalYears: '2013–2024' },
      { model: 'March', popularVariants: ['K13', 'K12'], typicalYears: '2007–2020' },
      { model: 'Clipper / NV100', popularVariants: ['DR17V / DR17W'], typicalYears: '2015–2023' },
      { model: 'Sunny / FB15', popularVariants: ['FB15', 'N16', 'N17'], typicalYears: '2000–2018' },
    ],
  },
  {
    brand: 'Mitsubishi',
    origin: 'Japan',
    models: [
      { model: 'Outlander', popularVariants: ['GG2W PHEV', 'GF7W'], typicalYears: '2013–2023' },
      { model: 'Montero / Sport', popularVariants: ['V88 / V98', 'KS1W'], typicalYears: '2008–2023' },
      { model: 'Lancer', popularVariants: ['EX (CY4A)', 'CS1 / CS3'], typicalYears: '2004–2017' },
      { model: 'Eclipse Cross', popularVariants: ['GK1W 1.5T'], typicalYears: '2018–2023' },
      { model: 'Xpander', popularVariants: ['NC1W 1.5L'], typicalYears: '2018–2024' },
    ],
  },
  {
    brand: 'Mazda',
    origin: 'Japan',
    models: [
      { model: 'Axela / Mazda 3', popularVariants: ['BM / BY Hybrid', 'BP'], typicalYears: '2014–2023' },
      { model: 'Demio / Mazda 2', popularVariants: ['DJ3FS / DJ5FS', 'DE3FS'], typicalYears: '2010–2022' },
      { model: 'CX-3', popularVariants: ['DK5FW', 'DKEFW'], typicalYears: '2015–2023' },
      { model: 'CX-5', popularVariants: ['KF / KE SkyActiv'], typicalYears: '2013–2024' },
    ],
  },
  {
    brand: 'Kia',
    origin: 'Korea',
    models: [
      { model: 'Sorento', popularVariants: ['UM 2.2 CRDi', 'XM'], typicalYears: '2011–2022' },
      { model: 'Sportage', popularVariants: ['QL', 'SL'], typicalYears: '2012–2022' },
      { model: 'Picanto', popularVariants: ['JA', 'TA'], typicalYears: '2012–2022' },
      { model: 'Stonic', popularVariants: ['1.0T'], typicalYears: '2018–2024' },
    ],
  },
  {
    brand: 'Hyundai',
    origin: 'Korea',
    models: [
      { model: 'Tucson', popularVariants: ['TL', 'LM'], typicalYears: '2012–2023' },
      { model: 'Santa Fe', popularVariants: ['DM / TM'], typicalYears: '2013–2023' },
      { model: 'Grand i10 / Eon', popularVariants: ['1.0L / 1.2L'], typicalYears: '2012–2021' },
    ],
  },
  {
    brand: 'Perodua',
    origin: 'Malaysia',
    models: [
      { model: 'Axia', popularVariants: ['1.0L Auto / Manual'], typicalYears: '2015–2023' },
      { model: 'Bezza', popularVariants: ['1.0L / 1.3L'], typicalYears: '2016–2023' },
      { model: 'Viva Elite', popularVariants: ['1.0L Auto / Manual'], typicalYears: '2010–2016' },
    ],
  },
  {
    brand: 'Mercedes-Benz',
    origin: 'Germany',
    models: [
      { model: 'C-Class', popularVariants: ['W205 C180 / C200 / C350e', 'W204'], typicalYears: '2010–2023' },
      { model: 'E-Class', popularVariants: ['W213 E200 / E350e', 'W212'], typicalYears: '2011–2023' },
      { model: 'CLA / A-Class', popularVariants: ['CLA180 / A180'], typicalYears: '2014–2023' },
    ],
  },
  {
    brand: 'BMW',
    origin: 'Germany',
    models: [
      { model: '3 Series', popularVariants: ['F30 318i / 320i / 330e', 'G20'], typicalYears: '2012–2023' },
      { model: '5 Series', popularVariants: ['G30 520d / 530e', 'F10'], typicalYears: '2011–2023' },
      { model: 'X1 / X3', popularVariants: ['F48 / G01'], typicalYears: '2014–2023' },
    ],
  },
  {
    brand: 'Micro / MG',
    origin: 'Sri Lanka / UK',
    models: [
      { model: 'Panda / Panda Cross', popularVariants: ['1.0L / 1.3L'], typicalYears: '2011–2020' },
      { model: 'MG ZS', popularVariants: ['1.0T / 1.5L / EV'], typicalYears: '2018–2024' },
    ],
  },
];
