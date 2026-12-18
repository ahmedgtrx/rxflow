// The infographics for Semester 402, straight from his Drive folder
// ("infographics" > subject > lecture). One entry per Drive file: the combined
// PDF of that lecture's sheets, which opens in the in-page Drive preview.
//
// `lectureId` is a catalog lecture id from content/402/catalog.js. A Drive
// lesson folder that has no single lecture of its own is left out on purpose
// rather than pointed at the nearest title.
window.libraryInfographics = window.libraryInfographics || {};
window.libraryInfographics["402"] = {
  files: [
    // Medicine 402-1
    { lectureId: "402-med402-1-002", name: "cons & cushing", driveId: "1JOYrxfK3rnGkD7RmRo_Kgufw9qPbJTzG" },
    { lectureId: "402-med402-1-010", name: "Hyperprolactinemia infographics", driveId: "1_Yl_lwgBh-GKo8267j98qHezCTsFbg13" },
    { lectureId: "402-med402-1-019", name: "Diabetes mellitus and diabetes insipidus", driveId: "1LLaZZ0tSlb3RXMrlkioJfAga4ZyE8d9I" },
    { lectureId: "402-med402-1-021", name: "Acromegaly by Instinct", driveId: "1qF5YO__qVB2LLnjq8994inA62bVx0TMM" },

    // Medicine 402-2, psychiatry
    { lectureId: "402-med402-2-001", name: "Antipsychotics", driveId: "1zMjrpNVsS0jcRoDqlnNDGv3CEChsPy29" },
    { lectureId: "402-med402-2-002", name: "Schizophrenia", driveId: "1nfcxl_l4ujcuwa2tylCGLnkH5M0RKyg-" },
    { lectureId: "402-med402-2-003", name: "Stress-related disorders", driveId: "1MJk9OISZkoY2Q2vnhdTMEvvhFATeoJG7" },
    { lectureId: "402-med402-2-004", name: "Mood disorders", driveId: "13a1UVCqlXm5LVSFO0KdFdnhQaScRUXb-" },
    { lectureId: "402-med402-2-005", name: "Eating disorders", driveId: "1x9u12aI5v7-aJNZ3v0XgPGNIhr1mcxu6" },
    { lectureId: "402-med402-2-006", name: "Mood stabilizers", driveId: "1sNC86p60cFE9SgwdOKjguVqixonF6sw9" },
    { lectureId: "402-med402-2-007", name: "Antidepressants", driveId: "1S8pQUGs4_kFXaSc-d_uCs8eXeKQ0G9D3" },
    { lectureId: "402-med402-2-008", name: "Child psychiatry", driveId: "1pjWt8BDDcYQ6uQBkGBVq0dLjrzYqVmTp" },
    { lectureId: "402-med402-2-009", name: "Psychiatric history taking and MSE", driveId: "1WVkn573OPUIe6d8GVoZ-XwYiVY2tNiro" },
    { lectureId: "402-med402-2-010", name: "Anxiety disorders and OCD", driveId: "184ZNZ2oJMgUv4F6CytkkcMoxPVWqSMgJ" },

    // Medicine 402-2, neurology
    { lectureId: "402-med402-2-ch06", name: "Cranial nerves", driveId: "1QnwHAiibF1H36bnMDrz_O6O8GIRVHNSD" },
    { lectureId: "402-med402-2-ch08", name: "Hemiplegia", driveId: "1n4Gom5_bHLq5rWDxex-oYiIcz0-Xs0rc" },

    // Surgery 402-1
    { lectureId: "402-sur402-1-001", name: "Hernia surgery", driveId: "1dR48ELu7vd0dD8gvJgwfTxPlXzeELmbB" },
    { lectureId: "402-sur402-1-003", name: "Breast diseases and cancer", driveId: "1et5Ub1YQMuXKvFcOCEd22WhYnNOHqP52" },
    { lectureId: "402-sur402-1-005", name: "Parathyroid gland", driveId: "1NzuIWwdFrlqH2q9ajs4hfoVBFkGNUheA" },

    // Surgery 402-2
    { lectureId: "402-sur402-2-001", name: "Cranial and peripheral nerve injury", driveId: "1edv2ArzNJoenAtnmRcDcgicdkvWqx0WG" },
    { lectureId: "402-sur402-2-002", name: "Disc prolapse", driveId: "12libD1pC2EMBM-s7-6eV9FzvIzXVtipr" },
    { lectureId: "402-sur402-2-003", name: "Head trauma", driveId: "1o6C1Mro1f7gXrXdXy7Kl9S5swl39x0Mb" },
    { lectureId: "402-sur402-2-004", name: "Hydrocephalus", driveId: "1yh7o0i86Fvtz6vYM3ot_ByHtH-gX-sKW" },
    { lectureId: "402-sur402-2-005", name: "Brain SOLs", driveId: "1YK5_fixbC1p4CeiI_mmujO-3df_NoZAm" },
    { lectureId: "402-sur402-2-006", name: "Spina bifida", driveId: "1Rx93ZhqUvGA4NuXoAiu1hiD3gtoVKGLc" },
    { lectureId: "402-sur402-2-007", name: "Spine trauma 2", driveId: "1CVY5mR1PMLZoFetUxuE8BbG03grEEyrI" },

    // Pediatrics 402
    { lectureId: "402-ped402-ch03", name: "Growth & development by Instinct", driveId: "1FzwdC6w-mHvVeY-a9XCXjkxp1zdDyK61" },

    // Gynecology & obstetrics 402
    { lectureId: "402-gyna402-001", name: "Anatomy", driveId: "1mGYnIhBbF3_M8wu_IC7svTDcd0UWgT9Z" },
    { lectureId: "402-gyna402-008", name: "Amenorrhea", driveId: "1_H6J0q4Bg8bssnlQdxJoSCqIAObU4cs8" },
    { lectureId: "402-gyna402-009", name: "Antepartum haemorrhage by Instinct", driveId: "1HQItDn4Q2gvTkBcG9VmK8cvJRlCaGghK" },
    { lectureId: "402-gyna402-012", name: "Menstrual cycle", driveId: "1OoqSguqyGB1fPi8MwfP6YrmML5hYT0YF" },
    { lectureId: "402-gyna402-019", name: "Bleeding in early pregnancy", driveId: "1r5ZANHD5WVD6EULwlCsMY1Xmko0GcohG" }
  ]
};
