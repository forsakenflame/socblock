/* УСЛОВНЫЕ ДАННЫЕ для демонстрации: числа придуманы и не отражают настоящие показатели. */
window.DEMO = true;
window.DATA = {
 "period": {
  "ru": "9 месяцев 2026 года",
  "kk": "2026 жылдың 9 айы"
 },
 "updated": "2026-10-06",
 "services": 2628249,
 "appointments": 2033700,
 "appointmentsPrev": 2011200,
 "refusals": 115304,
 "refusalsPrev": 115216,
 "refusalsByGK": 0,
 "recalcMillions": 5.2,
 "paymentTypes": [
  [1998, 3],
  [1999, 15],
  [2000, 17],
  [2006, 19],
  [2008, 26],
  [2010, 31],
  [2019, 36],
  [2020, 42],
  [2022, 46],
  [2023, 54],
  [2024, 62],
  [2026, 69]
 ],
 "flows": [
  {
   "id": "solidary",
   "total": 3311,
   "people": 8700,
   "items": [
    {
     "id": "solidary",
     "sum": 3230,
     "people": 6900,
     "unit": "pens"
    },
    {
     "id": "sotspom",
     "sum": 23,
     "people": 1040,
     "unit": "sotspom"
    },
    {
     "id": "ssp",
     "sum": 23,
     "people": 110,
     "unit": "osns"
    },
    {
     "id": "asp",
     "sum": 19,
     "people": 296,
     "unit": "asp"
    },
    {
     "id": "assistant",
     "sum": 16,
     "people": 308,
     "unit": "recip"
    }
   ]
  },
  {
   "id": "funded",
   "total": 3216,
   "people": 20000,
   "items": [
    {
     "id": "funded",
     "sum": 1770,
     "people": 4160,
     "unit": "contrib"
    },
    {
     "id": "soss",
     "sum": 846,
     "people": 4950,
     "unit": "soss"
    },
    {
     "id": "osms",
     "sum": 576,
     "people": 9520,
     "unit": "osms"
    },
    {
     "id": "ep",
     "sum": 9,
     "people": 32,
     "unit": "ep"
    },
    {
     "id": "platform",
     "sum": 12,
     "people": 1480,
     "unit": "platform"
    },
    {
     "id": "selfemp",
     "sum": 3,
     "people": 84,
     "unit": "selfemp"
    }
   ]
  }
 ],
 "channels": [
  {
   "id": "con",
   "value": 813000,
   "items": []
  },
  {
   "id": "proactive",
   "value": 737091,
   "items": [
    ["sv_child", 222000],
    ["birth", 214000],
    ["gosgarant", 141000],
    ["sv_job", 90600],
    ["mnogodet_family", 28800],
    ["mnogodet_mother", 13900],
    ["gsp_disab", 12200],
    ["disab_child", 6530],
    ["sv_ability", 4350],
    ["sgp", 1880],
    ["care_disab1", 1120],
    ["sv_preg", 445],
    ["burial", 231],
    ["gsp_loss", 12],
    ["sv_loss", 12],
    ["age_pension", 11]
   ]
  },
  {
   "id": "pep",
   "value": 529074,
   "items": [
    ["opv_return", 467000],
    ["sv_preg", 23700],
    ["sv_job", 17000],
    ["sv_child", 5930],
    ["gsp_disab", 3940],
    ["birth", 3510],
    ["burial", 3210],
    ["sv_ability", 1790],
    ["gsp_loss", 841],
    ["mnogodet_family", 781],
    ["sv_loss", 628],
    ["bpv", 360],
    ["siyap", 288],
    ["disab_child", 96]
   ]
  },
  {
   "id": "mobile",
   "value": 390250,
   "items": [
    ["sv_job", 211000],
    ["sv_child", 85100],
    ["birth", 75000],
    ["mnogodet_family", 17700],
    ["sv_preg", 1450]
   ]
  },
  {
   "id": "composite",
   "value": 158834,
   "items": [
    ["job_loss", 157000],
    ["edk", 1530],
    ["disab", 153],
    ["sv_ability", 136],
    ["disab_child", 15]
   ]
  }
 ],
 "opvReturn": {
  "opv": 237000,
  "so": 230000
 },
 "letters": {
  "in": 13200,
  "out": 13800
 },
 "eotinish": 6650,
 "branches": [
  ["KZ11", 73600, 2630, 75400, 2910, 8, 3, 6, 6],
  ["KZ15", 147000, 8840, 156000, 9220, 15, 2, 26, 7],
  ["KZ19", 121000, 7340, 120000, 7860, 5, 49, 15, 30],
  ["KZ23", 112000, 6080, 115000, 6300, 8, 5, 3, 4],
  ["KZ63", 75400, 2460, 73600, 2830, 4, 5, 7, 6],
  ["KZ31", 146000, 9680, 142000, 8760, 28, 26, 17, 11],
  ["KZ27", 94800, 3510, 89000, 3200, 35, 14, 54, 12],
  ["KZ35", 99900, 3620, 98100, 3120, 9, 5, 12, 14],
  ["KZ43", 77500, 6790, 81100, 6990, 10, 4, 12, 5],
  ["KZ39", 68300, 2350, 63700, 2160, 2, 9, 10, 3],
  ["KZ47", 81500, 7670, 76800, 6250, 26, 12, 19, 30],
  ["KZ55", 60900, 2160, 58400, 2370, 23, 16, 6, 14],
  ["KZ59", 56200, 593, 57200, 505, 6, 3, 8, 4],
  ["KZ61", 207000, 14200, 201000, 15200, 72, 19, 62, 25],
  ["KZ75", 160000, 8680, 163000, 7870, 40, 34, 47, 41],
  ["KZ71", 157000, 10800, 162000, 10800, 30, 28, 23, 18],
  ["KZ79", 133000, 8860, 124000, 8960, 18, 14, 5, 11],
  ["KZ10", 73600, 6030, 68900, 6510, 15, 9, 30, 3],
  ["KZ33", 67300, 2220, 64800, 2530, 47, 5, 10, 27],
  ["KZ62", 21700, 791, 21200, 871, 35, 14, 61, 14]
 ],
 "reasons": {
  "front": [
   ["r_docs_std", 146],
   ["r_incomplete_pack", 42],
   ["r_is_go", 32],
   ["r_rescan", 15],
   ["r_child_docs", 8],
   ["r_expired_id", 8],
   ["r_extra_docs", 8],
   ["r_form_incomplete", 7],
   ["r_child_order", 4],
   ["r_mismatch_applicant", 3],
   ["r_kandas", 2],
   ["r_reissue", 1]
  ],
  "back": [
   ["b_stazh", 128],
   ["b_term", 52],
   ["b_rescan", 45],
   ["b_risk_date", 41],
   ["b_extra_docs", 35],
   ["b_smd", 31],
   ["b_type", 28],
   ["b_size", 26],
   ["b_not_fixed", 15],
   ["b_mismatch", 10],
   ["b_project", 8],
   ["b_incomplete_pack", 8],
   ["b_date", 4],
   ["b_code", 3],
   ["b_form", 2]
  ]
 },
 "recipients": {
  "total": 6100000,
  "pensioners": 3410000,
  "social": 862000,
  "gsp": 263000
 },
 "osmsPeriod": "11.2026",
 "osms": [
  ["children", 11000000],
  ["pensioners", 1450000],
  ["students", 1200000],
  ["childcare", 327000],
  ["unemployed", 309000],
  ["lsi", 234000],
  ["maternity", 208000],
  ["pregnant", 126000],
  ["care_lsi1", 52300],
  ["mnogodet", 48000],
  ["convicts", 37100],
  ["childcare_disab", 30400],
  ["sizo", 22700],
  ["kandas", 6550]
 ]
};
