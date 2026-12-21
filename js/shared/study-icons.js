// Catalog IDs stay stable when a semester changes a course title.
const aliases = {
  "msk101-1": "msk", "msk101-2": "msk", "msk102-1": "msk", "msk102-2": "msk",
  fhb101: "biology", "fhb102-1": "biology", "fhb102-2": "biology",
  bio101: "biochemistry", bio102: "biochemistry", sta101: "biostatistics",
  psy101: "psychology", eth102: "ethics", "medical-ethics": "ethics",
  pcd102: "pcd", "pcd-202": "pcd", "course-materials": "course-material",
  met: "metabolism", "met-202": "metabolism", "end-202": "endocrinology",
  cardiology: "cvs", chest: "res",
  "rem-202": "research-methods", "dhb-1": "digestion", "dhb-2": "digestion",
  "cns-1": "neurology", "cns-2": "neurology", hyphy: "physiology",
  oph: "ophthalmology", otolaryngology: "ent", urs: "urology",
  med401: "medicine", med501: "medicine", "med402-1": "endocrinology", "med402-2": "neurology",
  sur401: "surgery", "sur402-1": "surgery", "sur402-2": "neurosurgery", sur501: "surgery", sur502: "surgery",
  pead401: "pediatrics", ped402: "pediatrics", ped501: "pediatrics",
  obg401: "obgyn", gyna402: "obgyn", gyn501: "obgyn", rad402: "radiology",
  gen501: "genetics", ort501: "orthopedics", reh501: "rehabilitation"
};

const paths = {
  msk: "M3 17c2-5 2-12 6-14l4 1-1 4-3-1 1 6c4-6 12-3 11 4-5 5-14 5-18 0Z",
  anatomy: "M8 4a3 3 0 0 1 8 0M9 7l-6 4m12-4 6 4M12 6v7m-5-3 1 5-1 6m10-11-1 5 1 6M8 15l4-2 4 2",
  biology: "M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18ZM11 8a3 3 0 1 1 0 6 3 3 0 1 1 0-6Zm5 7h1M8 17h1",
  biochemistry: "M9 3h6m-5 0v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 14h8",
  biostatistics: "M3 3v18h18M7 17v-5m6 5V5m6 12V9",
  embryology: "M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18Zm2 4a3 3 0 1 0 0 6 3 3 0 1 0 0-6Zm-3 4c-6 1-4 8 2 5l2-1",
  histology: "M7 3h5v9H7zM9 12v3m3-8a7 7 0 0 1 0 14M4 21h16M4 17h9",
  physiology: "M2 12h6l2-8 4 16 2-8h6",
  pharmacology: "M4 13 13 4a5 5 0 0 1 7 7l-9 9a5 5 0 0 1-7-7ZM9 8l7 7",
  psychology: "M8 3h8m-4 0v18m-4 0h8M4 5v3a8 8 0 0 0 16 0V5",
  pcd: "M4 7h16v14H4zM9 7V3h6v4m-3 4v6m-3-3h6",
  "clinical-skills": "M5 3h14v18H5zM9 3v3h6V3M8 14l3 3 5-6",
  clinical: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  ethics: "M12 3v18M5 6h14M8 21h8M5 6l-3 8q3 4 6 0L5 6Zm14 0-3 8q3 4 6 0Z",
  "medical-terminology": "M2 18 7 5l5 13m-8-5h6m5-3q6-3 6 2v6m0-4q-7-2-6 3 2 3 6-1",
  "infection-control": "M12 2 3 6v6q1 7 9 10 8-3 9-10V6zM8 12l3 3 5-6",
  microbiology: "M12 5a7 7 0 1 1 0 14 7 7 0 1 1 0-14Zm0-3v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M9 11h1m4 3h1",
  parasitology: "M4 5c9-7 16 3 7 7s-2 13 6 7c7-6-4-10-3-4 1 3 8-1 7-10",
  pathology: "M5 3h14v18H5zM9 3v3h6V3M8 12h8m-4-4v8M9 18h6",
  cvs: "M12 21 4 13C-3 5 7 0 12 7c5-7 15-2 8 6Z",
  res: "M12 3v8m0 0-5 5m5-5 5 5M9 7C5 6 1 18 3 20c2 2 7 0 7-2v-4m5-7c4-1 8 11 6 13-2 2-7 0-7-2v-4",
  metabolism: "M14 2 4 14h7l-1 8 10-12h-7z",
  him: "M12 2C9 7 4 11 5 16a7 7 0 0 0 14 0C20 11 15 7 12 2ZM9 15h6m-3-3v6",
  "course-material": "M2 5h8l2 3h10v12H2zM6 12h10M6 16h6",
  "reference-books": "M3 4h5v16H3zM8 4h5v16H8zM14 6l4-1 4 14-4 1zM3 8h10",
  digestion: "M8 2v6q0 4 4 1c8-8 14 9 3 11-6 1-7-7-11 2M4 2v7q0 4 3 5l-5 5",
  endocrinology: "M12 10C0-3 2 15 6 19q4 4 6-4 2 8 6 4c4-4 6-22-6-9Zm0 0v5",
  "research-methods": "M10 3a7 7 0 1 1 0 14 7 7 0 1 1 0-14Zm5 12 6 6M7 12V9m3 3V6m3 6v-2",
  neurology: "M12 5c-1-5-8-2-7 3-4 1-4 7 0 8-1 5 6 8 7 3 1 5 8 2 7-3 4-1 4-7 0-8 1-5-6-8-7-3v14M5 8l3 2m11-2-3 2M5 16l3-2m11 2-3-2",
  rep: "M12 3a6 6 0 1 1 0 12 6 6 0 1 1 0-12Zm0 12v7m-4-3h8",
  urology: "M9 10C12 0 2 2 2 10s8 9 7 3l-2-2q4 0 4 5v5m4-11c-3-10 7-8 7 0s-8 9-7 3l2-2q-4 0-4 5v5",
  lmt: "M12 2 2 21h20zM12 9v5m0 3v.5",
  com: "M12 4a3 3 0 1 1 0 6 3 3 0 1 1 0-6ZM6 21v-2a6 6 0 0 1 12 0v2M5 6a3 3 0 0 0 0 6m14-6a3 3 0 0 1 0 6M2 20v-3l2-2m18 5v-3l-2-2",
  ophthalmology: "M2 12Q12-3 22 12 12 27 2 12ZM12 9a3 3 0 1 1 0 6 3 3 0 1 1 0-6Z",
  ent: "M5 10C5-1 20 0 19 10c0 4-5 5-5 8-1 5-8 4-8-1m3-7c0-6 8-4 6 0-1 3-5 1-5 5",
  medicine: "M4 3v5a5 5 0 0 0 10 0V3M4 3h2m6 0h2M9 13v3a5 5 0 0 0 10 0v-3m0-4a2 2 0 1 0 0 4 2 2 0 1 0 0-4",
  surgery: "M3 21q6 0 11-5l-6-5q-5 5-5 10ZM9 12 18 3q3-2 3 2l-8 10M14 8l3 3",
  neurosurgery: "M4 19v-4C-2 3 13-3 18 6M8 21h6v-4M10 15l4-6 4 4-8 2Zm4-6 6-6 2 2-5 7",
  obgyn: "M2 9V6q3-4 6 2 4 2 8 0 3-6 6-2v3M7 8q0 7 4 8v5m6-13q0 7-4 8v5M3 9l2 1m16-1-2 1",
  pediatrics: "M12 4a9 9 0 1 1 0 18 9 9 0 1 1 0-18ZM12 2q5 5-1 6M8 12h.5m7 0h.5M9 16q3 3 6 0",
  geriatrics: "M7 8a5 5 0 0 1 10 0v13m-3 0h6M7 8v2a2 2 0 0 0 4 0V8",
  psychiatry: "M9 22v-4H5v-5H2l3-5a8 8 0 1 1 13 8v6M10 9q3-5 6 0-2 5-6 2",
  radiology: "M4 3h16v18H4zM12 6v12M8 9l4-2 4 2m-8 4 4-2 4 2m-8 4 4-2 4 2",
  genetics: "M5 2c0 10 14 10 14 20M19 2C19 12 5 12 5 22M6 5h12M9 9h6m-6 6h6m-9 4h12",
  immunology: "M12 2 4 5v7q0 6 8 10 8-4 8-10V5ZM9 8l3 4 3-4m-3 4v5",
  rheumatology: "M6 2v6l3 2h6l3-2V2M6 22v-6l3-2h6l3 2v6M2 10l2 2-2 2m20-4-2 2 2 2",
  orthopedics: "M8 4a3 3 0 1 0-4 4 3 3 0 0 0 4 4l4 4a3 3 0 0 0 4 4 3 3 0 1 0 4-4 3 3 0 0 0-4-4l-4-4a3 3 0 0 0-4-4Z",
  rehabilitation: "M15 2a2 2 0 1 0 0 4 2 2 0 1 0 0-4ZM4 11l5-4 5 2 3 4 4-2M13 9l-3 6 5 2 1 5M10 15l-3 5H2",
  "general-surgery": "M4 4l16 16M4 20 20 4M6 15a3 3 0 1 0 0 6 3 3 0 1 0 0-6Zm12 0a3 3 0 1 0 0 6 3 3 0 1 0 0-6Z",
  "vascular-surgery": "M10 22V11L3 4l3-2 6 6 6-6 3 2-7 7v11M5 14l5 4m4-4 6-4",
  "clinical-surgery": "M4 5h16v16H4zM9 3h6v4H9zM8 14h8m-4-4v8",
  osce: "M12 5a8 8 0 1 1 0 16 8 8 0 1 1 0-16ZM9 2h6m-3 0v3m0 8 4-4m2-2 2-2"
};

export function studyIcon(id) {
  const icon = document.createElement("span");
  icon.className = "study-icon";
  icon.setAttribute("aria-hidden", "true");
  const path = paths[aliases[id] ?? id] ?? "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14";
  icon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
  return icon;
}
