// Telangana-exclusive locations for "On the Goo"

export const CITIES = {
  Hyderabad: {
    name: 'Hyderabad',
    center: [17.4126, 78.4400],
    hubs: [
      { name: 'Hitech City (Cyber Towers)', lat: 17.4504, lng: 78.3808, tag: 'IT Corridor' },
      { name: 'Gachibowli (Financial Dist)', lat: 17.4169, lng: 78.3424, tag: 'IT & Finance' },
      { name: 'Madhapur (Durgam Cheruvu)', lat: 17.4375, lng: 78.3982, tag: 'Metro Hub' },
      { name: 'Kondapur (Botanical Garden)', lat: 17.4600, lng: 78.3548, tag: 'Tech Hub' },
      { name: 'Kukatpally (KPHB Metro)', lat: 17.4948, lng: 78.3996, tag: 'Metro Hub' },
      { name: 'Miyapur Metro', lat: 17.4968, lng: 78.3614, tag: 'West Terminal' },
      { name: 'Ameerpet Metro', lat: 17.4375, lng: 78.4483, tag: 'Interchange' },
      { name: 'Begumpet', lat: 17.4447, lng: 78.4664, tag: 'Central Hub' },
      { name: 'Secunderabad Junction', lat: 17.4344, lng: 78.5013, tag: 'Railway Hub' },
      { name: 'Panjagutta Metro', lat: 17.4259, lng: 78.4512, tag: 'Central' },
      { name: 'Banjara Hills (Rd No. 12)', lat: 17.4126, lng: 78.4400, tag: 'Uptown' },
      { name: 'Jubilee Hills Checkpost', lat: 17.4286, lng: 78.4126, tag: 'Media Hub' },
      { name: 'Mehdipatnam (PVNR Exp)', lat: 17.3958, lng: 78.4312, tag: 'West Gateway' },
      { name: 'Charminar (Old City)', lat: 17.3616, lng: 78.4747, tag: 'Heritage Hub' },
      { name: 'LB Nagar Metro', lat: 17.3457, lng: 78.5522, tag: 'East Terminal' },
      { name: 'Uppal Metro', lat: 17.4018, lng: 78.5602, tag: 'East Hub' },
      { name: 'Kompally (Medchal Hwy)', lat: 17.5372, lng: 78.4852, tag: 'North Gateway' },
      { name: 'Narsingi (ORR Exit 18)', lat: 17.3861, lng: 78.3561, tag: 'ORR Hub' },
      { name: 'Shamshabad (RGIA Airport)', lat: 17.2403, lng: 78.4294, tag: 'Airport' },
      { name: 'Patancheru (ORR Exit 3)', lat: 17.5326, lng: 78.2642, tag: 'Industrial' },
    ],
  },
  Warangal: {
    name: 'Warangal',
    center: [17.9850, 79.5600],
    hubs: [
      { name: 'Hanamkonda Chowrasta', lat: 18.0072, lng: 79.5584, tag: 'Central Hub' },
      { name: 'Kazipet Railway Junction', lat: 17.9784, lng: 79.5050, tag: 'Railway' },
      { name: 'Warangal Fort & Bus Stand', lat: 17.9689, lng: 79.5941, tag: 'Transit Hub' },
      { name: 'NIT Warangal Campus', lat: 17.9835, lng: 79.5308, tag: 'University' },
      { name: 'Subedari (Collectorate)', lat: 18.0005, lng: 79.5508, tag: 'Admin Hub' },
    ],
  },
  Karimnagar: {
    name: 'Karimnagar',
    center: [18.4386, 79.1288],
    hubs: [
      { name: 'Karimnagar Bus Station', lat: 18.4386, lng: 79.1288, tag: 'Central Hub' },
      { name: 'Tower Circle', lat: 18.4362, lng: 79.1260, tag: 'Market' },
      { name: 'Lower Manair Dam', lat: 18.3991, lng: 79.1380, tag: 'Bypass' },
      { name: 'Kothapalli Junction', lat: 18.4775, lng: 79.0921, tag: 'North Gate' },
    ],
  },
  Nizamabad: {
    name: 'Nizamabad',
    center: [18.6725, 78.0941],
    hubs: [
      { name: 'Nizamabad Bus Stand', lat: 18.6725, lng: 78.0941, tag: 'Central Hub' },
      { name: 'Nizamabad Railway Station', lat: 18.6710, lng: 78.1005, tag: 'Railway' },
      { name: 'Dichpally NH44', lat: 18.5877, lng: 78.1652, tag: 'Highway' },
      { name: 'Bodhan Road Cross', lat: 18.6650, lng: 78.0550, tag: 'West Gate' },
    ],
  },
  Khammam: {
    name: 'Khammam',
    center: [17.2473, 80.1514],
    hubs: [
      { name: 'Khammam Bus Stand', lat: 17.2473, lng: 80.1514, tag: 'Central Hub' },
      { name: 'Wyra Road Junction', lat: 17.2420, lng: 80.1630, tag: 'Commercial' },
      { name: 'Khammam Railway Station', lat: 17.2512, lng: 80.1456, tag: 'Railway' },
      { name: 'Lakaram Tank Bund', lat: 17.2625, lng: 80.1652, tag: 'North Hub' },
    ],
  },
};

// All Telangana Districts & Major Hubs (District-to-District / City-to-City)
export const INTERCITY_LOCATIONS = [
  // Greater Hyderabad & Surrounding Districts
  { name: 'Hyderabad', state: 'Greater Hyderabad', kind: 'Capital Metro', lat: 17.3850, lng: 78.4867 },
  { name: 'Rangareddy (Shamshabad)', state: 'Greater Hyderabad', kind: 'District HQ', lat: 17.2602, lng: 78.3970 },
  { name: 'Medchal-Malkajgiri', state: 'Greater Hyderabad', kind: 'District HQ', lat: 17.6297, lng: 78.4814 },
  { name: 'Sangareddy District', state: 'Greater Hyderabad', kind: 'District HQ', lat: 17.6140, lng: 78.0816 },
  { name: 'Vikarabad District', state: 'Greater Hyderabad', kind: 'District HQ', lat: 17.3364, lng: 77.9048 },
  { name: 'Yadadri Bhuvanagiri', state: 'Central Telangana', kind: 'Temple & District HQ', lat: 17.5150, lng: 78.8886 },
  { name: 'Medak District', state: 'Central Telangana', kind: 'District HQ', lat: 18.0453, lng: 78.2608 },
  { name: 'Siddipet District', state: 'Central Telangana', kind: 'District HQ', lat: 18.1019, lng: 78.8521 },

  // Warangal & East Telangana Districts
  { name: 'Warangal District', state: 'East Telangana', kind: 'Major City', lat: 17.9689, lng: 79.5941 },
  { name: 'Hanumakonda District', state: 'East Telangana', kind: 'District HQ', lat: 18.0072, lng: 79.5584 },
  { name: 'Jangaon District', state: 'East Telangana', kind: 'District HQ', lat: 17.7266, lng: 79.1520 },
  { name: 'Mahabubabad District', state: 'East Telangana', kind: 'District HQ', lat: 17.5982, lng: 80.0020 },
  { name: 'Mulugu District', state: 'East Telangana', kind: 'District HQ', lat: 18.1924, lng: 79.9430 },
  { name: 'Jayashankar Bhupalpally', state: 'East Telangana', kind: 'District HQ', lat: 18.4310, lng: 79.8602 },
  { name: 'Khammam District', state: 'East Telangana', kind: 'Major City', lat: 17.2473, lng: 80.1514 },
  { name: 'Bhadradri Kothagudem', state: 'East Telangana', kind: 'District HQ', lat: 17.5544, lng: 80.6197 },
  { name: 'Bhadrachalam', state: 'East Telangana', kind: 'Temple Town', lat: 17.6688, lng: 80.8936 },

  // South Telangana Districts
  { name: 'Nalgonda District', state: 'South Telangana', kind: 'District HQ', lat: 17.0575, lng: 79.2690 },
  { name: 'Suryapet District', state: 'South Telangana', kind: 'Highway City', lat: 17.1415, lng: 79.6236 },
  { name: 'Mahabubnagar District', state: 'South Telangana', kind: 'Major City', lat: 16.7488, lng: 78.0035 },
  { name: 'Nagarkurnool District', state: 'South Telangana', kind: 'District HQ', lat: 16.4804, lng: 78.3168 },
  { name: 'Wanaparthy District', state: 'South Telangana', kind: 'District HQ', lat: 16.3623, lng: 78.0628 },
  { name: 'Jogulamba Gadwal', state: 'South Telangana', kind: 'District HQ', lat: 16.2336, lng: 77.8081 },
  { name: 'Narayanpet District', state: 'South Telangana', kind: 'District HQ', lat: 16.7454, lng: 77.4962 },

  // North Telangana Districts
  { name: 'Karimnagar District', state: 'North Telangana', kind: 'Major City', lat: 18.4386, lng: 79.1288 },
  { name: 'Rajanna Sircilla', state: 'North Telangana', kind: 'District HQ', lat: 18.3894, lng: 78.8075 },
  { name: 'Jagtial District', state: 'North Telangana', kind: 'District HQ', lat: 18.7895, lng: 78.9120 },
  { name: 'Peddapalli (Ramagundam)', state: 'North Telangana', kind: 'District HQ', lat: 18.6130, lng: 79.3766 },
  { name: 'Mancherial District', state: 'North Telangana', kind: 'District HQ', lat: 18.8679, lng: 79.4639 },
  { name: 'Nizamabad District', state: 'North Telangana', kind: 'Major City', lat: 18.6725, lng: 78.0941 },
  { name: 'Kamareddy District', state: 'North Telangana', kind: 'District HQ', lat: 18.3202, lng: 78.3420 },
  { name: 'Nirmal District', state: 'North Telangana', kind: 'District HQ', lat: 19.0964, lng: 78.3430 },
  { name: 'Adilabad District', state: 'North Telangana', kind: 'District HQ', lat: 19.6641, lng: 78.5320 },
  { name: 'Komaram Bheem Asifabad', state: 'North Telangana', kind: 'District HQ', lat: 19.3652, lng: 79.2886 },
];
