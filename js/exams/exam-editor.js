export function createExamEditor(toolbar, semester, courses, types, selectedType, change) {
  const dialog = document.createElement("dialog");
  dialog.className = "rx-panel exam-editor";
  dialog.setAttribute("aria-labelledby", "exam-editor-title");
  dialog.innerHTML = `
    <h2 id="exam-editor-title"></h2>
    <form>
      <label>Module<select name="course" required></select></label>
      <fieldset><legend>Exam type</legend><div class="exam-options"></div></fieldset>
      <label>Date<input type="date" name="date" required></label>
      <p role="alert"></p>
      <div class="exam-buttons">
        <button type="button" class="segment-button">Cancel</button>
        <button type="submit" class="primary-button">Save</button>
      </div>
    </form>`;
  const form = dialog.querySelector("form");
  const fields = form.elements;
  const saveButton = form.querySelector("[type=submit]");
  const error = form.querySelector("[role=alert]");
  fields.course.add(new Option("Select a module", ""));
  for (const [id, title] of courses) fields.course.add(new Option(title, id));
  for (const [value, label] of Object.entries(types)) {
    const choice = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "examType";
    radio.value = value;
    choice.append(radio, label);
    form.querySelector(".exam-options").append(choice);
  }

  let editing;
  function open(exam) {
    editing = exam;
    dialog.querySelector("h2").textContent = exam ? "Edit exam" : "Add exam";
    fields.course.value = courses.has(exam?.subjectId) ? exam.subjectId : "";
    fields.examType.value = exam?.type ?? selectedType();
    fields.date.value = exam?.date ?? "";
    error.textContent = "";
    dialog.showModal();
  }
  form.querySelector("[type=button]").onclick = () => dialog.close();
  form.onsubmit = async event => {
    event.preventDefault();
    const subjectId = fields.course.value;
    error.textContent = "";
    saveButton.disabled = true;
    try {
      await change(editing, {
        ...editing,
        semester,
        subjectId,
        subject: courses.get(subjectId),
        type: fields.examType.value,
        date: fields.date.value
      });
      dialog.close();
    } catch (failure) {
      error.textContent = failure.message;
    } finally {
      saveButton.disabled = false;
    }
  };

  function button(text, onClick, exam) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = text;
    el.className = "segment-button";
    if (exam) el.setAttribute("aria-label", text + " " + exam.subject);
    el.onclick = onClick;
    return el;
  }

  const add = button("+ Add exam", () => open());
  add.className = "primary-button";
  toolbar.append(add, dialog);

  return exam => {
    const actions = document.createElement("span");
    actions.className = "exam-actions";
    const remove = button("Delete", async () => {
      if (!confirm(`Delete the ${exam.subject} ${types[exam.type]} exam on ${exam.date}?`)) return;
      remove.disabled = true;
      try {
        await change(exam, null);
      } catch (failure) {
        alert(failure.message);
        remove.disabled = false;
      }
    }, exam);
    actions.append(button("Edit", () => open(exam), exam), remove);
    return actions;
  };
}
