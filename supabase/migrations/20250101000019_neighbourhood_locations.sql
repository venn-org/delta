-- =============================================================================
-- 0019 · Neighbourhood-level locations; the hard filter stays the CITY
--
-- WHY. 0014 collapsed coverage to four city rows because the six hand-curated
-- Mumbai neighbourhoods and their adjacency graph did not scale past one city.
-- That made "where do you want to live?" a question with four answers, which
-- tells the matcher almost nothing: two people in Mumbai could be 40 km and two
-- hours apart. Decision ("option A"):
--
--   * HARD FILTER = same city. Cities are where a flatmate search is bounded.
--   * Neighbourhoods only affect RANK, through straight-line distance between
--     centroids. No hand-drawn adjacency graph to maintain.
--   * Users pick up to 3 neighbourhoods. Stations and landmarks (BKC, Cyber
--     City, HITEC City, ...) exist ONLY as search helpers in the picker
--     ("shows areas within 2 km") and are never stored in answers.
--
-- WHAT CHANGES.
--   1. areas gains kind / lat / lng / subtitle. The four city rows become
--      kind = 'city' and STAY live: existing answers and profiles.home_area_id
--      point at them, and venn_area_similarity scores them at 0.5 against any
--      neighbourhood in the same city. The app simply stops offering them.
--   2. Reference data: neighbourhoods, stations and landmarks per city. The six
--      Mumbai slugs retired in 0014 are reused and reactivated.
--   3. area_distance_km() — haversine.
--   4. venn_area_similarity: distance-based within a city.
--   5. compute_matches_for / enqueue_neighbours: same-city instead of
--      same-area-or-adjacent. area_adjacency is no longer read anywhere (the
--      table is left in place, unused).
--   6. get_area_interest(): "N people are looking here" social proof.
--   7. Locality question copy.
-- =============================================================================

-- --- 1. Columns -----------------------------------------------------------------
alter table areas
  add column kind text not null default 'neighbourhood'
    check (kind in ('city', 'neighbourhood', 'station', 'landmark')),
  add column lat double precision,
  add column lng double precision,
  add column subtitle text;

update areas set kind = 'city'
 where slug in ('mumbai', 'delhi', 'bangalore', 'hyderabad');

-- --- 2. Reference data ------------------------------------------------------------
-- COORDINATES ARE APPROXIMATE centroids (roughly 100-300 m). They only feed a
-- 12 km linear falloff and a "within 2 km" suggestion, so that is enough, but
-- they were not surveyed and SHOULD BE REVIEWED before launch in a new city.
--
-- NCR: people rent across Delhi, Gurugram and Noida as one market and commute
-- across the borders, so Gurugram and Noida neighbourhoods are filed under
-- city 'Delhi' (the subtitle says which). Same-city filtering therefore treats
-- all of NCR as one pool.
--
-- Slugs: neighbourhoods plain ('andheri-w'), stations 'stn-', landmarks 'lm-',
-- Noida sectors 'noida-sector-N'. Slugs are globally unique; unique(city,name)
-- also holds, which is why stations read "Ameerpet Metro" next to the
-- neighbourhood "Ameerpet".
insert into areas (city, name, slug, kind, lat, lng, subtitle, is_live) values
  -- ===== Mumbai · neighbourhoods =====
  ('Mumbai', 'Powai',          'powai',       'neighbourhood', 19.1176, 72.9060, null, true),
  ('Mumbai', 'Andheri West',   'andheri-w',   'neighbourhood', 19.1364, 72.8296, 'Western line · Metro 1', true),
  ('Mumbai', 'Andheri East',   'andheri-e',   'neighbourhood', 19.1197, 72.8697, 'Metro 1', true),
  ('Mumbai', 'Vile Parle',     'vile-parle',  'neighbourhood', 19.0990, 72.8440, 'Western line', true),
  ('Mumbai', 'Lower Parel',    'lower-parel', 'neighbourhood', 18.9930, 72.8300, 'Western line', true),
  ('Mumbai', 'Bandra West',    'bandra-w',    'neighbourhood', 19.0596, 72.8295, 'Western line', true),
  ('Mumbai', 'Goregaon East',  'goregaon-e',  'neighbourhood', 19.1663, 72.8526, 'Western line · Metro 7', true),
  ('Mumbai', 'Goregaon West',  'goregaon-w',  'neighbourhood', 19.1550, 72.8400, 'Western line', true),
  ('Mumbai', 'Bandra East',    'bandra-e',    'neighbourhood', 19.0620, 72.8480, null, true),
  ('Mumbai', 'Khar',           'khar',        'neighbourhood', 19.0700, 72.8400, 'Western line', true),
  ('Mumbai', 'Santacruz',      'santacruz',   'neighbourhood', 19.0810, 72.8410, 'Western line', true),
  ('Mumbai', 'Juhu',           'juhu',        'neighbourhood', 19.1075, 72.8263, null, true),
  ('Mumbai', 'Versova',        'versova',     'neighbourhood', 19.1310, 72.8140, 'Metro 1', true),
  ('Mumbai', 'Malad West',     'malad-w',     'neighbourhood', 19.1860, 72.8480, 'Western line', true),
  ('Mumbai', 'Malad East',     'malad-e',     'neighbourhood', 19.1860, 72.8560, 'Western line', true),
  ('Mumbai', 'Kandivali',      'kandivali',   'neighbourhood', 19.2040, 72.8520, 'Western line', true),
  ('Mumbai', 'Borivali',       'borivali',    'neighbourhood', 19.2290, 72.8570, 'Western line', true),
  ('Mumbai', 'Mulund',         'mulund',      'neighbourhood', 19.1720, 72.9560, 'Central line', true),
  ('Mumbai', 'Vikhroli',       'vikhroli',    'neighbourhood', 19.1100, 72.9270, 'Central line', true),
  ('Mumbai', 'Ghatkopar',      'ghatkopar',   'neighbourhood', 19.0860, 72.9080, 'Central line · Metro 1', true),
  ('Mumbai', 'Kurla',          'kurla',       'neighbourhood', 19.0728, 72.8826, 'Central line · Harbour line', true),
  ('Mumbai', 'Chembur',        'chembur',     'neighbourhood', 19.0620, 72.8990, 'Harbour line · Monorail', true),
  ('Mumbai', 'Dadar',          'dadar',       'neighbourhood', 19.0178, 72.8478, 'Western line · Central line', true),
  ('Mumbai', 'Worli',          'worli',       'neighbourhood', 19.0176, 72.8170, null, true),
  ('Mumbai', 'Colaba',         'colaba',      'neighbourhood', 18.9067, 72.8147, null, true),
  ('Mumbai', 'Fort',           'fort',        'neighbourhood', 18.9322, 72.8350, 'Central line', true),
  ('Mumbai', 'Sion',           'sion',        'neighbourhood', 19.0390, 72.8619, 'Central line', true),
  ('Mumbai', 'Wadala',         'wadala',      'neighbourhood', 19.0170, 72.8590, 'Harbour line · Monorail', true),
  ('Mumbai', 'Thane',          'thane',       'neighbourhood', 19.2183, 72.9781, 'Central line', true),
  ('Mumbai', 'Vashi',          'vashi',       'neighbourhood', 19.0771, 72.9986, 'Harbour line', true),
  ('Mumbai', 'CBD Belapur',    'cbd-belapur', 'neighbourhood', 19.0230, 73.0390, 'Harbour line', true),
  ('Mumbai', 'Kharghar',       'kharghar',    'neighbourhood', 19.0330, 73.0700, 'Harbour line', true),
  ('Mumbai', 'Airoli',         'airoli',      'neighbourhood', 19.1590, 72.9990, 'Trans-Harbour line', true),
  -- ===== Mumbai · stations =====
  ('Mumbai', 'Churchgate',          'stn-churchgate',  'station', 18.9322, 72.8264, 'Western line', true),
  ('Mumbai', 'CSMT',                'stn-csmt',        'station', 18.9400, 72.8353, 'Central line · Harbour line', true),
  ('Mumbai', 'Dadar Station',       'stn-dadar',       'station', 19.0186, 72.8430, 'Western line · Central line', true),
  ('Mumbai', 'Bandra Station',      'stn-bandra',      'station', 19.0544, 72.8402, 'Western line · Harbour line', true),
  ('Mumbai', 'Andheri Station',     'stn-andheri',     'station', 19.1197, 72.8464, 'Western line · Metro 1', true),
  ('Mumbai', 'Borivali Station',    'stn-borivali',    'station', 19.2307, 72.8567, 'Western line', true),
  ('Mumbai', 'Kurla Station',       'stn-kurla',       'station', 19.0654, 72.8795, 'Central line · Harbour line', true),
  ('Mumbai', 'Thane Station',       'stn-thane',       'station', 19.1860, 72.9755, 'Central line', true),
  ('Mumbai', 'Ghatkopar Station',   'stn-ghatkopar',   'station', 19.0860, 72.9080, 'Central line · Metro 1', true),
  ('Mumbai', 'Vashi Station',       'stn-vashi',       'station', 19.0630, 72.9985, 'Harbour line', true),
  ('Mumbai', 'Lower Parel Station', 'stn-lower-parel', 'station', 18.9950, 72.8300, 'Western line', true),
  -- ===== Mumbai · landmarks =====
  ('Mumbai', 'BKC',                  'lm-bkc',             'landmark', 19.0680, 72.8700, 'Bandra Kurla Complex', true),
  ('Mumbai', 'Nariman Point',        'lm-nariman-point',   'landmark', 18.9256, 72.8242, 'South Mumbai business district', true),
  ('Mumbai', 'SEEPZ & MIDC',         'lm-seepz-midc',      'landmark', 19.1197, 72.8760, 'Andheri East tech and export zone', true),
  ('Mumbai', 'IIT Bombay',           'lm-iit-bombay',      'landmark', 19.1334, 72.9133, 'Powai', true),
  ('Mumbai', 'Mindspace Malad',      'lm-mindspace-malad', 'landmark', 19.1790, 72.8330, 'IT park', true),
  ('Mumbai', 'Airoli Knowledge Park','lm-airoli-kp',       'landmark', 19.1550, 72.9970, 'IT park', true),
  ('Mumbai', 'TISS',                 'lm-tiss',            'landmark', 19.0450, 72.9170, 'Deonar', true),

  -- ===== Delhi NCR · neighbourhoods (Gurugram and Noida included; see above) =====
  ('Delhi', 'Hauz Khas',         'hauz-khas',         'neighbourhood', 28.5494, 77.2001, 'Yellow line', true),
  ('Delhi', 'Saket',             'saket',             'neighbourhood', 28.5245, 77.2066, 'Yellow line', true),
  ('Delhi', 'Malviya Nagar',     'malviya-nagar',     'neighbourhood', 28.5355, 77.2100, 'Yellow line', true),
  ('Delhi', 'Lajpat Nagar',      'lajpat-nagar',      'neighbourhood', 28.5677, 77.2433, 'Pink line · Violet line', true),
  ('Delhi', 'Greater Kailash',   'greater-kailash',   'neighbourhood', 28.5482, 77.2380, null, true),
  ('Delhi', 'South Extension',   'south-extension',   'neighbourhood', 28.5700, 77.2200, 'Pink line', true),
  ('Delhi', 'Vasant Kunj',       'vasant-kunj',       'neighbourhood', 28.5200, 77.1580, null, true),
  ('Delhi', 'Defence Colony',    'defence-colony',    'neighbourhood', 28.5740, 77.2330, null, true),
  ('Delhi', 'Karol Bagh',        'karol-bagh',        'neighbourhood', 28.6519, 77.1909, 'Blue line', true),
  ('Delhi', 'Rajouri Garden',    'rajouri-garden',    'neighbourhood', 28.6492, 77.1210, 'Blue line', true),
  ('Delhi', 'Dwarka',            'dwarka',            'neighbourhood', 28.5823, 77.0500, 'Blue line', true),
  ('Delhi', 'Janakpuri',         'janakpuri',         'neighbourhood', 28.6219, 77.0878, 'Blue line · Magenta line', true),
  ('Delhi', 'Laxmi Nagar',       'laxmi-nagar',       'neighbourhood', 28.6304, 77.2773, 'Blue line', true),
  ('Delhi', 'Mukherjee Nagar',   'mukherjee-nagar',   'neighbourhood', 28.7058, 77.2070, null, true),
  ('Delhi', 'Kamla Nagar',       'kamla-nagar',       'neighbourhood', 28.6830, 77.2050, null, true),
  ('Delhi', 'Rohini',            'rohini',            'neighbourhood', 28.7380, 77.1130, 'Red line', true),
  ('Delhi', 'Connaught Place',   'connaught-place',   'neighbourhood', 28.6315, 77.2167, 'Yellow line · Blue line', true),
  ('Delhi', 'Nehru Place',       'nehru-place',       'neighbourhood', 28.5491, 77.2519, 'Violet line', true),
  ('Delhi', 'Okhla',             'okhla',             'neighbourhood', 28.5355, 77.2740, 'Violet line', true),
  ('Delhi', 'Munirka',           'munirka',           'neighbourhood', 28.5570, 77.1730, 'Pink line', true),
  ('Delhi', 'Mayur Vihar',       'mayur-vihar',       'neighbourhood', 28.6080, 77.2970, 'Blue line', true),
  ('Delhi', 'Pitampura',         'pitampura',         'neighbourhood', 28.6980, 77.1320, 'Red line', true),
  ('Delhi', 'Golf Course Road',  'golf-course-road',  'neighbourhood', 28.4400, 77.1020, 'Gurugram · Rapid Metro', true),
  ('Delhi', 'DLF Phase 3',       'dlf-phase-3',       'neighbourhood', 28.4930, 77.0950, 'Gurugram · Yellow line', true),
  ('Delhi', 'Sushant Lok',       'sushant-lok',       'neighbourhood', 28.4650, 77.0720, 'Gurugram', true),
  ('Delhi', 'Sohna Road',        'sohna-road',        'neighbourhood', 28.4100, 77.0420, 'Gurugram', true),
  ('Delhi', 'MG Road Gurugram',  'mg-road-gurugram',  'neighbourhood', 28.4795, 77.0800, 'Gurugram · Yellow line', true),
  ('Delhi', 'Udyog Vihar',       'udyog-vihar',       'neighbourhood', 28.5050, 77.0870, 'Gurugram', true),
  ('Delhi', 'Noida Sector 62',   'noida-sector-62',   'neighbourhood', 28.6280, 77.3650, 'Noida · Blue line', true),
  ('Delhi', 'Noida Sector 18',   'noida-sector-18',   'neighbourhood', 28.5700, 77.3210, 'Noida · Blue line', true),
  ('Delhi', 'Noida Sector 50',   'noida-sector-50',   'neighbourhood', 28.5700, 77.3600, 'Noida · Aqua line', true),
  ('Delhi', 'Noida Sector 137',  'noida-sector-137',  'neighbourhood', 28.5070, 77.4000, 'Noida · Aqua line', true),
  ('Delhi', 'Greater Noida West','greater-noida-west','neighbourhood', 28.5900, 77.4300, 'Noida', true),
  -- ===== Delhi NCR · stations =====
  ('Delhi', 'New Delhi Station',  'stn-new-delhi',         'station', 28.6430, 77.2190, 'Airport Express · Yellow line', true),
  ('Delhi', 'Hazrat Nizamuddin',  'stn-nizamuddin',        'station', 28.5880, 77.2530, 'Railway · Pink line', true),
  ('Delhi', 'Kashmere Gate',      'stn-kashmere-gate',     'station', 28.6677, 77.2279, 'Red line · Yellow line · Violet line', true),
  ('Delhi', 'Rajiv Chowk Metro',  'stn-rajiv-chowk',       'station', 28.6328, 77.2197, 'Yellow line · Blue line', true),
  ('Delhi', 'Huda City Centre',   'stn-huda-city-centre',  'station', 28.4590, 77.0720, 'Yellow line · Gurugram', true),
  ('Delhi', 'Noida City Centre',  'stn-noida-city-centre', 'station', 28.5745, 77.3560, 'Blue line · Aqua line', true),
  ('Delhi', 'Dwarka Sector 21',   'stn-dwarka-sector-21',  'station', 28.5520, 77.0580, 'Blue line · Airport Express', true),
  ('Delhi', 'Hauz Khas Metro',    'stn-hauz-khas',         'station', 28.5440, 77.2060, 'Yellow line · Magenta line', true),
  ('Delhi', 'Anand Vihar',        'stn-anand-vihar',       'station', 28.6470, 77.3160, 'Blue line · Pink line', true),
  ('Delhi', 'Botanical Garden',   'stn-botanical-garden',  'station', 28.5640, 77.3340, 'Blue line · Magenta line', true),
  -- ===== Delhi NCR · landmarks =====
  ('Delhi', 'Cyber City',         'lm-cyber-city',  'landmark', 28.4950, 77.0890, 'Gurugram business district', true),
  ('Delhi', 'Aerocity',           'lm-aerocity',    'landmark', 28.5530, 77.1200, 'Business and airport district', true),
  ('Delhi', 'DU North Campus',    'lm-du-north',    'landmark', 28.6900, 77.2100, 'Delhi University', true),
  ('Delhi', 'JNU',                'lm-jnu',         'landmark', 28.5400, 77.1660, 'Jawaharlal Nehru University', true),
  ('Delhi', 'IIT Delhi',          'lm-iit-delhi',   'landmark', 28.5450, 77.1925, 'Hauz Khas', true),
  ('Delhi', 'AIIMS Delhi',        'lm-aiims-delhi', 'landmark', 28.5672, 77.2100, 'Ansari Nagar', true),

  -- ===== Bangalore · neighbourhoods =====
  ('Bangalore', 'Koramangala',     'koramangala',     'neighbourhood', 12.9352, 77.6245, null, true),
  ('Bangalore', 'Indiranagar',     'indiranagar',     'neighbourhood', 12.9784, 77.6408, 'Namma Metro Purple line', true),
  ('Bangalore', 'HSR Layout',      'hsr-layout',      'neighbourhood', 12.9116, 77.6389, null, true),
  ('Bangalore', 'BTM Layout',      'btm-layout',      'neighbourhood', 12.9166, 77.6101, null, true),
  ('Bangalore', 'Jayanagar',       'jayanagar',       'neighbourhood', 12.9308, 77.5838, 'Namma Metro Green line', true),
  ('Bangalore', 'JP Nagar',        'jp-nagar',        'neighbourhood', 12.9063, 77.5857, null, true),
  ('Bangalore', 'Whitefield',      'whitefield',      'neighbourhood', 12.9698, 77.7499, 'Namma Metro Purple line', true),
  ('Bangalore', 'Marathahalli',    'marathahalli',    'neighbourhood', 12.9591, 77.6974, null, true),
  ('Bangalore', 'Bellandur',       'bellandur',       'neighbourhood', 12.9260, 77.6762, null, true),
  ('Bangalore', 'Sarjapur Road',   'sarjapur-road',   'neighbourhood', 12.9100, 77.6870, null, true),
  ('Bangalore', 'Electronic City', 'electronic-city', 'neighbourhood', 12.8452, 77.6602, 'Namma Metro Yellow line', true),
  ('Bangalore', 'Hebbal',          'hebbal',          'neighbourhood', 13.0358, 77.5970, null, true),
  ('Bangalore', 'Malleshwaram',    'malleshwaram',    'neighbourhood', 13.0035, 77.5643, 'Namma Metro Green line', true),
  ('Bangalore', 'Rajajinagar',     'rajajinagar',     'neighbourhood', 12.9910, 77.5530, 'Namma Metro Green line', true),
  ('Bangalore', 'Basavanagudi',    'basavanagudi',    'neighbourhood', 12.9422, 77.5738, 'Namma Metro Green line', true),
  ('Bangalore', 'Banashankari',    'banashankari',    'neighbourhood', 12.9255, 77.5468, 'Namma Metro Green line', true),
  ('Bangalore', 'Vijayanagar',     'vijayanagar',     'neighbourhood', 12.9719, 77.5350, 'Namma Metro Purple line', true),
  ('Bangalore', 'Domlur',          'domlur',          'neighbourhood', 12.9610, 77.6387, null, true),
  ('Bangalore', 'CV Raman Nagar',  'cv-raman-nagar',  'neighbourhood', 12.9850, 77.6640, null, true),
  ('Bangalore', 'KR Puram',        'kr-puram',        'neighbourhood', 13.0070, 77.6960, 'Namma Metro Purple line', true),
  ('Bangalore', 'Bommanahalli',    'bommanahalli',    'neighbourhood', 12.9081, 77.6238, null, true),
  ('Bangalore', 'Kalyan Nagar',    'kalyan-nagar',    'neighbourhood', 13.0250, 77.6400, null, true),
  ('Bangalore', 'HBR Layout',      'hbr-layout',      'neighbourhood', 13.0330, 77.6200, null, true),
  ('Bangalore', 'Frazer Town',     'frazer-town',     'neighbourhood', 12.9990, 77.6140, null, true),
  ('Bangalore', 'Richmond Town',   'richmond-town',   'neighbourhood', 12.9650, 77.6000, null, true),
  ('Bangalore', 'MG Road',         'mg-road',         'neighbourhood', 12.9756, 77.6068, 'Namma Metro Purple line', true),
  ('Bangalore', 'Ulsoor',          'ulsoor',          'neighbourhood', 12.9810, 77.6200, 'Namma Metro Purple line', true),
  ('Bangalore', 'Brookefield',     'brookefield',     'neighbourhood', 12.9660, 77.7140, null, true),
  ('Bangalore', 'Kadubeesanahalli','kadubeesanahalli','neighbourhood', 12.9360, 77.6970, null, true),
  ('Bangalore', 'RT Nagar',        'rt-nagar',        'neighbourhood', 13.0210, 77.5950, null, true),
  -- ===== Bangalore · stations =====
  ('Bangalore', 'Majestic',              'stn-majestic',        'station', 12.9763, 77.5729, 'Namma Metro Purple line · Green line', true),
  ('Bangalore', 'MG Road Metro',         'stn-mg-road',         'station', 12.9756, 77.6068, 'Namma Metro Purple line', true),
  ('Bangalore', 'Indiranagar Metro',     'stn-indiranagar',     'station', 12.9784, 77.6385, 'Namma Metro Purple line', true),
  ('Bangalore', 'Baiyappanahalli',       'stn-baiyappanahalli', 'station', 12.9907, 77.6520, 'Namma Metro Purple line', true),
  ('Bangalore', 'Whitefield Metro',      'stn-whitefield',      'station', 12.9955, 77.7580, 'Namma Metro Purple line', true),
  ('Bangalore', 'Yeshwanthpur',          'stn-yeshwanthpur',    'station', 13.0230, 77.5500, 'Namma Metro Green line', true),
  ('Bangalore', 'Silk Board',            'stn-silk-board',      'station', 12.9170, 77.6230, 'Namma Metro Yellow line', true),
  ('Bangalore', 'Electronic City Metro', 'stn-electronic-city', 'station', 12.8450, 77.6710, 'Namma Metro Yellow line', true),
  ('Bangalore', 'Banashankari Metro',    'stn-banashankari',    'station', 12.9155, 77.5736, 'Namma Metro Green line', true),
  -- ===== Bangalore · landmarks =====
  ('Bangalore', 'Whitefield ITPL',         'lm-itpl',                'landmark', 12.9856, 77.7370, 'IT park', true),
  ('Bangalore', 'Manyata Tech Park',       'lm-manyata',             'landmark', 13.0470, 77.6200, 'IT park', true),
  ('Bangalore', 'Embassy Tech Village',    'lm-embassy-tech-village','landmark', 12.9390, 77.6900, 'Outer Ring Road', true),
  ('Bangalore', 'Bagmane Tech Park',       'lm-bagmane',             'landmark', 12.9790, 77.6640, 'CV Raman Nagar', true),
  ('Bangalore', 'Infosys Electronic City', 'lm-infosys-ec',          'landmark', 12.8440, 77.6600, 'Electronic City', true),
  ('Bangalore', 'IISc',                    'lm-iisc',                'landmark', 13.0219, 77.5671, 'Indian Institute of Science', true),
  ('Bangalore', 'Christ University',       'lm-christ-university',   'landmark', 12.9340, 77.6060, 'Hosur Road', true),

  -- ===== Hyderabad · neighbourhoods =====
  ('Hyderabad', 'Gachibowli',         'gachibowli',         'neighbourhood', 17.4401, 78.3489, null, true),
  ('Hyderabad', 'Madhapur',           'madhapur',           'neighbourhood', 17.4486, 78.3908, null, true),
  ('Hyderabad', 'Kondapur',           'kondapur',           'neighbourhood', 17.4600, 78.3640, null, true),
  ('Hyderabad', 'Jubilee Hills',      'jubilee-hills',      'neighbourhood', 17.4326, 78.4071, 'Hyderabad Metro Red line', true),
  ('Hyderabad', 'Banjara Hills',      'banjara-hills',      'neighbourhood', 17.4150, 78.4380, null, true),
  ('Hyderabad', 'Kukatpally',         'kukatpally',         'neighbourhood', 17.4948, 78.3996, 'Hyderabad Metro Red line', true),
  ('Hyderabad', 'KPHB Colony',        'kphb',               'neighbourhood', 17.4850, 78.3890, 'Hyderabad Metro Red line', true),
  ('Hyderabad', 'Miyapur',            'miyapur',            'neighbourhood', 17.4968, 78.3560, 'Hyderabad Metro Red line', true),
  ('Hyderabad', 'Begumpet',           'begumpet',           'neighbourhood', 17.4440, 78.4670, 'Hyderabad Metro Red line', true),
  ('Hyderabad', 'Ameerpet',           'ameerpet',           'neighbourhood', 17.4375, 78.4482, 'Hyderabad Metro Red line · Blue line', true),
  ('Hyderabad', 'SR Nagar',           'sr-nagar',           'neighbourhood', 17.4400, 78.4440, 'Hyderabad Metro Red line', true),
  ('Hyderabad', 'Secunderabad',       'secunderabad',       'neighbourhood', 17.4399, 78.4983, 'Hyderabad Metro Green line', true),
  ('Hyderabad', 'Manikonda',          'manikonda',          'neighbourhood', 17.4030, 78.3870, null, true),
  ('Hyderabad', 'Narsingi',           'narsingi',           'neighbourhood', 17.3900, 78.3550, null, true),
  ('Hyderabad', 'Financial District', 'financial-district', 'neighbourhood', 17.4170, 78.3430, null, true),
  ('Hyderabad', 'Tolichowki',         'tolichowki',         'neighbourhood', 17.4000, 78.4150, null, true),
  ('Hyderabad', 'Mehdipatnam',        'mehdipatnam',        'neighbourhood', 17.3950, 78.4400, null, true),
  ('Hyderabad', 'Attapur',            'attapur',            'neighbourhood', 17.3680, 78.4260, null, true),
  ('Hyderabad', 'LB Nagar',           'lb-nagar',           'neighbourhood', 17.3457, 78.5522, 'Hyderabad Metro Red line', true),
  ('Hyderabad', 'Uppal',              'uppal',              'neighbourhood', 17.4058, 78.5591, 'Hyderabad Metro Blue line', true),
  ('Hyderabad', 'Habsiguda',          'habsiguda',          'neighbourhood', 17.4050, 78.5400, 'Hyderabad Metro Blue line', true),
  ('Hyderabad', 'Tarnaka',            'tarnaka',            'neighbourhood', 17.4270, 78.5320, 'Hyderabad Metro Blue line', true),
  ('Hyderabad', 'Malkajgiri',         'malkajgiri',         'neighbourhood', 17.4500, 78.5260, null, true),
  ('Hyderabad', 'Madinaguda',         'madinaguda',         'neighbourhood', 17.4950, 78.3500, null, true),
  ('Hyderabad', 'Nizampet',           'nizampet',           'neighbourhood', 17.5160, 78.3880, null, true),
  ('Hyderabad', 'Bachupally',         'bachupally',         'neighbourhood', 17.5440, 78.3600, null, true),
  ('Hyderabad', 'Somajiguda',         'somajiguda',         'neighbourhood', 17.4250, 78.4600, 'Hyderabad Metro Red line', true),
  ('Hyderabad', 'Chanda Nagar',       'chanda-nagar',       'neighbourhood', 17.4930, 78.3250, null, true),
  -- ===== Hyderabad · stations =====
  ('Hyderabad', 'Secunderabad Junction', 'stn-secunderabad', 'station', 17.4339, 78.5013, 'Railway · Hyderabad Metro Green line', true),
  ('Hyderabad', 'Nampally Station',      'stn-nampally',     'station', 17.3910, 78.4690, 'Railway · Hyderabad Metro Red line', true),
  ('Hyderabad', 'Ameerpet Metro',        'stn-ameerpet',     'station', 17.4352, 78.4480, 'Hyderabad Metro Red line · Blue line', true),
  ('Hyderabad', 'Miyapur Metro',         'stn-miyapur',      'station', 17.4968, 78.3560, 'Hyderabad Metro Red line', true),
  ('Hyderabad', 'LB Nagar Metro',        'stn-lb-nagar',     'station', 17.3457, 78.5522, 'Hyderabad Metro Red line', true),
  ('Hyderabad', 'Raidurg Metro',         'stn-raidurg',      'station', 17.4450, 78.3830, 'Hyderabad Metro Blue line', true),
  ('Hyderabad', 'HITEC City Metro',      'stn-hitec-city',   'station', 17.4478, 78.3770, 'Hyderabad Metro Blue line', true),
  ('Hyderabad', 'Nagole Metro',          'stn-nagole',       'station', 17.3705, 78.5601, 'Hyderabad Metro Blue line', true),
  ('Hyderabad', 'JBS Parade Ground',     'stn-jbs',          'station', 17.4460, 78.4990, 'Hyderabad Metro Green line · Red line', true),
  ('Hyderabad', 'MGBS',                  'stn-mgbs',         'station', 17.3780, 78.4800, 'Hyderabad Metro Green line · Red line', true),
  -- ===== Hyderabad · landmarks =====
  ('Hyderabad', 'HITEC City',              'lm-hitec-city', 'landmark', 17.4435, 78.3772, 'IT hub', true),
  ('Hyderabad', 'Raheja Mindspace',        'lm-mindspace',  'landmark', 17.4380, 78.3830, 'IT park', true),
  ('Hyderabad', 'IIIT Hyderabad',          'lm-iiit-h',     'landmark', 17.4455, 78.3489, 'Gachibowli', true),
  ('Hyderabad', 'University of Hyderabad', 'lm-uoh',        'landmark', 17.4600, 78.3330, 'Gachibowli', true),
  ('Hyderabad', 'ISB',                     'lm-isb',        'landmark', 17.4340, 78.3420, 'Indian School of Business', true),
  ('Hyderabad', 'Osmania University',      'lm-osmania',    'landmark', 17.4140, 78.5280, 'Tarnaka', true)
on conflict (slug) do update set
  city = excluded.city,
  name = excluded.name,
  kind = excluded.kind,
  lat = excluded.lat,
  lng = excluded.lng,
  subtitle = excluded.subtitle,
  is_live = true;

-- --- 3. Distance ------------------------------------------------------------------
-- Great-circle distance in km (haversine). Null in, null out.
create or replace function area_distance_km(
  lat1 double precision, lng1 double precision,
  lat2 double precision, lng2 double precision
)
returns double precision
language sql
immutable
parallel safe
as $$
  select 2 * 6371.0 * asin(sqrt(least(1.0,
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2))
      * power(sin(radians(lng2 - lng1) / 2), 2)
  )));
$$;

-- --- 4. Area-set similarity -------------------------------------------------------
-- Still best matching pair (see 0007). Per pair:
--   same slug                                  -> 1.0
--   same city, both have coordinates           -> greatest(0, 1 - km / 12)
--   same city, either lacks coordinates        -> 0.5   (a legacy city row)
--   different city / unknown slug              -> 0
create or replace function venn_area_similarity(p_a jsonb, p_b jsonb)
returns numeric
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(max(
    case
      when x.slug = y.slug then 1.0
      else coalesce((
        select
          case
            when ax.city <> ay.city then 0::numeric
            when ax.lat is null or ax.lng is null
              or ay.lat is null or ay.lng is null then 0.5::numeric
            else greatest(
              0::numeric,
              1 - (area_distance_km(ax.lat, ax.lng, ay.lat, ay.lng) / 12.0)::numeric
            )
          end
        from areas ax, areas ay
        where ax.slug = x.slug and ay.slug = y.slug
      ), 0)
    end
  ), 0)::numeric
  from jsonb_array_elements_text(coalesce(p_a -> 'areas', '[]'::jsonb)) as x(slug),
       jsonb_array_elements_text(coalesce(p_b -> 'areas', '[]'::jsonb)) as y(slug);
$$;

-- --- 5a. compute_matches_for: hard filter is the city -----------------------------
-- Copy of 0017 with two changes: v_my_city is read alongside is_live, and the
-- same-area-or-adjacent predicate becomes `ca.city = v_my_city`.
create or replace function compute_matches_for(p_user uuid)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me    profiles;
  v_live  boolean;
  v_my_city text;
  v_count int := 0;
begin
  select * into v_me from profiles where id = p_user;

  -- Not matchable: clear any stale rows and stop.
  if not found or v_me.status <> 'active' or v_me.home_area_id is null then
    delete from match_results where user_id = p_user;
    return 0;
  end if;

  select is_live, city into v_live, v_my_city from areas where id = v_me.home_area_id;
  if not coalesce(v_live, false) then
    delete from match_results where user_id = p_user;
    return 0;
  end if;

  with candidates as (
    -- HARD FILTERS. Predicates, not score penalties: "would never work"
    -- must not be rescuable by scoring 98% on everything else (§5.1).
    select c.id
    from profiles c
    join areas ca on ca.id = c.home_area_id and ca.is_live
    where c.id <> p_user
      and c.status = 'active'
      -- Same city. Neighbourhood closeness is a RANK signal, scored by
      -- venn_area_similarity, not a filter (migration 0019).
      and ca.city = v_my_city
      -- seeker↔haver and seeker↔seeker work. Two flat owners do not.
      and not (v_me.role = 'haver' and c.role = 'haver')
      and not exists (
        select 1 from blocks b
        where (b.blocker_id = p_user and b.blocked_id = c.id)
           or (b.blocker_id = c.id   and b.blocked_id = p_user)
      )
      and not exists (
        select 1 from interests i
        where i.status = 'passed'
          and ((i.from_user = p_user and i.to_user = c.id)
            or (i.from_user = c.id   and i.to_user = p_user))
      )
  ),
  dims as (
    select
      cand.id as candidate_id,
      q.key,
      q.comparator,
      q.weight,
      q.friction_sensitive,
      venn_similarity(
        q.comparator, q.ordinal_min, q.ordinal_max,
        mine.value, theirs.value, mine.ordinal, theirs.ordinal
      ) as sim,
      -- Option-level copy when both picked the same option ("Both night
      -- owls"), else the question's fallback ("Same budget").
      coalesce(
        (select opt ->> 'match_label'
         from jsonb_array_elements(coalesce(q.options, '[]'::jsonb)) opt
         where opt ->> 'value' = mine.value ->> 'choice'
           and mine.value ->> 'choice' = theirs.value ->> 'choice'
         limit 1),
        q.match_label
      ) as match_label,
      -- Same lookup for the icon: the shared option's, else the question's.
      coalesce(
        (select opt ->> 'icon'
         from jsonb_array_elements(coalesce(q.options, '[]'::jsonb)) opt
         where opt ->> 'value' = mine.value ->> 'choice'
           and mine.value ->> 'choice' = theirs.value ->> 'choice'
         limit 1),
        q.icon
      ) as icon,
      -- Friction copy describes THEIR habit: "Hosts on weekends".
      coalesce(
        (select opt ->> 'friction_label'
         from jsonb_array_elements(coalesce(q.options, '[]'::jsonb)) opt
         where opt ->> 'value' = theirs.value ->> 'choice'
         limit 1),
        q.friction_label
      ) as friction_label
    from candidates cand
    join questions q
      on q.is_active and q.comparator <> 'none'
    join answers mine
      on mine.user_id = p_user and mine.question_key = q.key
    join answers theirs
      on theirs.user_id = cand.id and theirs.question_key = q.key
  ),
  scored as (
    select
      candidate_id,
      round(100 * sum(weight * sim) / nullif(sum(weight), 0))::int as score,
      jsonb_object_agg(
        key, jsonb_build_object('sim', round(sim, 3), 'w', weight)
      ) as breakdown,
      coalesce(
        jsonb_agg(
          jsonb_build_object('key', key, 'label', match_label, 'icon', icon)
          order by weight desc
        ) filter (where sim >= 0.85 and match_label is not null),
        '[]'::jsonb
      ) as reasons,
      coalesce(
        jsonb_agg(
          jsonb_build_object('key', key, 'label', friction_label)
          order by weight desc
        ) filter (where sim <= 0.4 and friction_sensitive
                    and friction_label is not null),
        '[]'::jsonb
      ) as frictions
    from dims
    where sim is not null
    group by candidate_id
    having sum(weight) > 0
       -- Budget that cannot overlap at all is a hard filter, expressed
       -- generically: any range dimension scoring zero disqualifies.
       and bool_and(not (comparator = 'range_overlap' and sim = 0))
  ),
  ranked as (
    select
      candidate_id, score, breakdown, reasons, frictions,
      row_number() over (order by score desc, candidate_id) as rank
    from scored
    -- Capped: beyond this nobody scrolls, and it bounds n² growth (§8.1).
    limit 200
  ),
  wipe as (
    delete from match_results where user_id = p_user
  )
  insert into match_results
    (user_id, candidate_id, score, rank, breakdown, reasons, frictions, computed_at)
  select p_user, candidate_id, score, rank::int, breakdown, reasons, frictions, now()
  from ranked;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- --- 5b. enqueue_neighbours: the same rule ----------------------------------------
-- Everyone in the same city needs their list rebuilt when someone joins.
create or replace function enqueue_neighbours(p_user uuid)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_area uuid;
  v_city text;
  v_count int := 0;
begin
  select home_area_id into v_area from profiles where id = p_user;
  if v_area is null then return 0; end if;

  select city into v_city from areas where id = v_area;
  if v_city is null then return 0; end if;

  insert into match_jobs (user_id, reason, priority)
  select p.id, 'new_neighbour', 5
  from profiles p
  join areas pa on pa.id = p.home_area_id
  where p.id <> p_user
    and p.status = 'active'
    and pa.city = v_city
  on conflict (user_id) where locked_at is null do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- --- 6. Social proof: how many people are looking in each area --------------------
-- Counts DISTINCT ACTIVE profiles whose locality answer lists the slug, and
-- only returns rows with at least 10, so a small number can never single
-- anyone out. Security definer because answers are self-only under RLS; the
-- output is aggregate counts and nothing else.
create or replace function get_area_interest()
returns table (slug text, looking int)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select s.slug, count(distinct a.user_id)::int as looking
  from answers a
  join profiles p on p.id = a.user_id and p.status = 'active'
  cross join lateral jsonb_array_elements_text(
    case when jsonb_typeof(a.value -> 'areas') = 'array'
         then a.value -> 'areas' else '[]'::jsonb end
  ) as s(slug)
  where a.question_key = 'locality'
  group by s.slug
  having count(distinct a.user_id) >= 10;
$$;

revoke execute on function get_area_interest() from public, anon, authenticated;
grant execute on function get_area_interest() to anon, authenticated;

-- --- 7. Question copy -------------------------------------------------------------
-- match_label is the reason tag ("Close by") shown when the area sets score
-- >= 0.85, i.e. a shared area or one within about 1.8 km. It is used verbatim
-- for set_overlap, so it must read as a statement about the pair.
update questions
   set prompt = 'Where do you want to live? Pick up to 3 areas.',
       helper = 'Not sure? Tell me where you commute to and I''ll suggest areas nearby.',
       ack    = 'Nice. I''ll rank people near those areas first.',
       match_label = 'Close by'
 where key = 'locality';

-- --- 8. Recompute -----------------------------------------------------------------
-- Filter and scoring both changed; match_results holds the old output.
select compute_matches_for(p.id)
from profiles p
where p.status = 'active';

-- -----------------------------------------------------------------------------
-- A flat sits in a neighbourhood, never on a station or landmark (those are
-- search helpers) nor on a whole-city row. Body identical to 0008 except the
-- area lookup, which now only resolves live neighbourhoods; anything else
-- becomes a null area, exactly as an unknown slug already did.
-- -----------------------------------------------------------------------------
create or replace function upsert_flat(p_owner uuid, p_draft jsonb)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  insert into flats (
    owner_id, area_id, rent_share_paise, deposit_paise,
    bhk, amenities, available_from, photo_paths
  )
  values (
    p_owner,
    (select id from areas
     where slug = p_draft ->> 'area_slug' and kind = 'neighbourhood' and is_live),
    nullif(p_draft ->> 'rent_share_paise', '')::int,
    nullif(p_draft ->> 'deposit_paise', '')::int,
    p_draft ->> 'bhk',
    coalesce(
      (select array_agg(value) from jsonb_array_elements_text(p_draft -> 'amenities')),
      '{}'
    ),
    nullif(p_draft ->> 'available_from', '')::date,
    coalesce(
      (select array_agg(value) from jsonb_array_elements_text(p_draft -> 'photo_paths')),
      '{}'
    )
  )
  on conflict (owner_id) do update set
    area_id          = excluded.area_id,
    rent_share_paise = excluded.rent_share_paise,
    deposit_paise    = excluded.deposit_paise,
    bhk              = excluded.bhk,
    amenities        = excluded.amenities,
    available_from   = excluded.available_from,
    photo_paths      = excluded.photo_paths;
$$;

