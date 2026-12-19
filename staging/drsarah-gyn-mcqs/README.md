# Dr Sara gynaecology and obstetrics MCQs — staged, not live

Branch `drsarah-gyn-mcqs`. Nothing here is on `main` and nothing is deployed, so
the live site is unchanged until this branch is merged.

540 questions are added to `content/402/mcqs.js` under the module
`gyna402` (Gynaecology & Obstetrics 402). They show up in that module's practice
panel as seven sets:

| Set | Questions | Source |
| --- | --- | --- |
| Exam 2026 anovulation PCO and endometriosis | 115 | `MCQ 2026 mid.pdf`, Week 4 (pp 39-54) |
| Exam 2026 abnormal uterine action and hypertension | 130 | `MCQ 2026 mid.pdf`, Week 5 (pp 58-77) |
| Exam 2026 medical disorders and fetal wellbeing | 125 | `MCQ 2026 mid.pdf`, Week 7 (pp 81-98) |
| Exam 2026 infections twins and puerperium | 115 | `MCQ 2026 mid.pdf`, Week 9 (pp 102-118) |
| Exam 2025 | 30 | `REV 2025.pdf`, the "Quiz 501 Jan 2025" paper |
| Infertility | 20 | `Answers infertility.pdf` |
| Menopause | 5 | `menopause 501 answers.pdf` |

## Where the answers came from

- The four mid-bank weeks: the printed `Key answer Week N` pages in the same
  PDF. Every one of the 485 questions has a key letter, and every key letter
  exists among that question's options.
- The Jan 2025 quiz, the infertility set and the menopause quiz: the correct
  option is highlighted in the PDF (pink or yellow). Each question was read by
  measuring the highlight on every option row and taking the single clearly
  marked one; a question with no clear highlight was left out rather than
  guessed.

## What was left out

- **Week 2 and Week 3 of the mid bank (230 questions).** The file has no answer
  key for those two weeks, so they cannot be scored. This is decision 1.
- **41 matching items in the Jan 2025 quiz.** Their answers are stamped letters
  in the left margin (images, not text). They can be read by eye but not
  reliably by machine, and a wrong key is worse than a missing one. They are
  listed in `review.csv` with their page numbers if they are wanted later.
- **29 questions that repeat a question already in the file** (the Jan 2025
  quiz overlaps the mid bank almost completely). The copy with the printed key
  was kept.
- **1 infertility question with no highlighted answer** (Q126, p4).

`review.csv` lists every dropped and every doubtful row with its source file,
question number and page: the 41 unread matching items, the 29 duplicates, the
unmarked question, and 3 pairs that share a stem but carry different options
(both copies are kept, since they are different questions).

## Decision 1 — Week 2 and Week 3 (230 questions)

If they are wanted, the answers have to come from the Dr Sara lecture decks in
the same Drive folder (pre-eclampsia, CPD, malpresentation, menopause,
infertility and the rest) and would be marked as unverified until a doctor
checks them.

## Decision 2 — do the two 501 papers belong to 501?

The Jan 2025 quiz is titled "Quiz 501 Jan 2025" and the menopause set is titled
"Gyna 1: Menopause Quiz" with 501 in its file name, but both sit in the Dr Sara
folder with the 402 material and their content matches the 402 gynaecology
lectures.

If they belong to 501: move those 35 questions out of `content/402/mcqs.js` into
`content/501/mcqs.js` and change their `moduleId` from `gyna402` to `obgyn`
(the 501 Obstetrics & Gynecology module). They are already isolated for that in
`if-501-then-move-to-501.json`.

## Reviewing it

`questions-gyna402.json` holds the 540 questions alone, in the same format as
the site file, if you want to read them without the other 232.

To look at it in the app before merging: `git checkout drsarah-gyn-mcqs`, run
the site locally, open 402 and then Gynaecology & Obstetrics.
