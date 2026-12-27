(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const key = "tarotargentino.suenos.v1";
  const dayKeys = ["1","2","3","4","5","6","7"];
  const dayLabels = ["La primera huella","El cuaderno de lo invisible","Las señales que se repiten","Una pausa para mirar","Recordar que estoy soñando","El mundo desde adentro","Lo que vuelve con nosotros"];
  const state = { completed: [], notes: {} };
  let drafts = Object.create(null);
  let current = "1";
  let writable = true;
  const status = $("storage-status");
  const feedback = $("note-status");
  function validate(raw) {
    if (!raw || typeof raw !== "object") return;
    if (Array.isArray(raw.completed)) state.completed = dayKeys.filter(d => raw.completed.includes(d));
    if (raw.notes && typeof raw.notes === "object") {
      for (const d of dayKeys) if (typeof raw.notes[d] === "string") state.notes[d] = raw.notes[d].slice(0,3000);
    }
  }
  try { const saved = localStorage.getItem(key); if (saved) validate(JSON.parse(saved)); }
  catch { writable = false; status.textContent = "No pudimos leer tu diario local. Podés usar esta sesión y descargar tus notas."; }
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify(state));
      writable = true;
      status.textContent = "";
      return true;
    } catch {
      writable = false;
      status.textContent = "Tu navegador no permite guardar estos datos. Permanecen en esta sesión: descargá el diario antes de salir.";
      return false;
    }
  }
  const checks = Array.from(document.querySelectorAll("[data-day]"));
  function updateProgress() {
    checks.forEach(check => {
      check.checked = state.completed.includes(check.dataset.day);
      check.closest(".day").classList.toggle("is-complete",check.checked);
    });
    $("progress").value = state.completed.length;
    $("progress-text").textContent = state.completed.length + " de 7 días explorados";
  }
  checks.forEach(check => {
    check.closest("label").hidden = false;
    check.addEventListener("change", () => {
      state.completed = dayKeys.filter(day => checks.some(c => c.dataset.day === day && c.checked));
      persist();
      updateProgress();
    });
  });
  updateProgress();
  $("progress-area").hidden = false;
  $("journal-controls").hidden = false;
  const textarea = $("journal-note");
  function showDay() {
    textarea.value = Object.hasOwn(drafts,current) ? drafts[current] : (state.notes[current] || "");
    feedback.textContent = Object.hasOwn(drafts,current) ? "Borrador sin guardar." : state.notes[current] ? "Nota guardada." : "";
  }
  showDay();
  textarea.addEventListener("input", () => {
    drafts[current] = textarea.value;
    feedback.textContent = "Borrador sin guardar.";
  });
  $("journal-day").addEventListener("change", event => {
    current = event.target.value;
    showDay();
  });
  $("save-note").addEventListener("click", () => {
    const value = textarea.value.trim();
    if (value) state.notes[current] = value;
    else delete state.notes[current];
    delete drafts[current];
    feedback.textContent = persist() ? (value ? "Nota guardada en este navegador." : "Nota vacía.") : "Nota conservada solo en esta sesión.";
  });
  $("delete-note").addEventListener("click", () => {
    if (!state.notes[current] && !textarea.value) return;
    if (!window.confirm("¿Borrar la nota de este día de tu diario?")) return;
    delete state.notes[current];
    delete drafts[current];
    textarea.value = "";
    feedback.textContent = persist() ? "Nota borrada." : "Nota borrada de esta sesión.";
  });
  $("export-notes").addEventListener("click", () => {
    const lines = ["Laboratorio de sueños · Tarot Argentino","Diario personal (guardado y borradores de esta sesión)",""];
    dayKeys.forEach((day,i) => {
      lines.push("Día " + day + " · " + dayLabels[i] + (state.completed.includes(day) ? " · explorado" : ""));
      const note = Object.hasOwn(drafts,day) ? drafts[day] : state.notes[day];
      if (note) lines.push(note);
      lines.push("");
    });
    const url = URL.createObjectURL(new Blob([lines.join("\n")],{type:"text/plain;charset=utf-8"}));
    const a = document.createElement("a");
    a.href = url; a.download = "mi-diario-de-suenos.txt";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url),1000);
    feedback.textContent = "Diario preparado para descargar.";
  });
  $("erase-data").addEventListener("click", () => {
    if (!window.confirm("¿Borrar todas tus notas y todo el progreso guardado en este navegador? Esta acción no se puede deshacer.")) return;
    try { localStorage.removeItem(key); writable = true; status.textContent = ""; }
    catch { writable = false; status.textContent = "No pudimos confirmar el borrado local. Eliminá los datos del sitio desde los ajustes de tu navegador."; }
    state.completed=[]; state.notes={}; drafts=Object.create(null);
    updateProgress(); showDay();
    feedback.textContent = writable ? "Diario y progreso borrados." : "Datos de esta sesión borrados.";
  });
  let printState;
  window.addEventListener("beforeprint", () => {
    if (printState) return;
    printState = Array.from(document.querySelectorAll(".day details"), detail => [detail,detail.open]);
    printState.forEach(([detail]) => detail.open=true);
  });
  window.addEventListener("afterprint", () => {
    if (!printState) return;
    printState.forEach(([detail,open]) => detail.open=open);
    printState=undefined;
  });
  $("print-course").addEventListener("click", () => window.print());
})();
