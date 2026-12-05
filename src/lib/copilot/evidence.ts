import { sources, type AnswerBlock, type ChatRequest, type FinderContext, type Language } from "./contracts";
import { listingSource } from "./input";

export type Evidence = Record<string, AnswerBlock>;
type Row = FinderContext["results"][number];

function listing(row: Row, position: number) {
  const url = listingSource(row.source);
  return url && url !== sources.classes.url ? [{ position, url }] : [];
}

function choose(language: Language) {
  return (english: string, spanish: string) => language === "es" ? spanish : english;
}

export function makeEvidence(request: ChatRequest): Evidence {
  const l = choose(request.language);
  const finder = request.shareContext && request.context?.finder;
  const record = request.shareContext && request.context?.record;
  const facts: Evidence = {
    permitApply: { kind: "evidence", sources: ["permit"], text: l(
      "Choose the term and submit an ePermit request in CUNYfirst for each course you want to take at another CUNY college.",
      "Elige el período y presenta una solicitud de ePermit en CUNYfirst por cada curso que quieras tomar en otra institución de CUNY.") },
    permitSeat: { kind: "evidence", sources: ["permit"], text: l(
      "An approved ePermit gives you permission to register. You still need to enroll at the host college at your registration appointment. Seats can fill before then.",
      "Un ePermit aprobado te da permiso para inscribirte. Aún debes matricularte en la institución anfitriona en tu cita de inscripción. Los cupos pueden agotarse antes.") },
    permitStatus: { kind: "advisor", sources: ["permitStatus", "permit"], text: l(
      "Your college’s decision is private to CUNYfirst. Open My ePermit for the requested term to see the status and registrar comments. Your home registrar can confirm the decision.",
      "Consulta «My ePermit» en CUNYfirst para el período de tu solicitud. Allí figuran el estado y los comentarios de Registro. La oficina de Registro de tu institución de origen puede confirmar la decisión.") },
    permitFit: { kind: "advisor", sources: ["transfer", "permit"], text: l(
      "Look up the host course in Transfer Explorer in the direction of your home college. Ask your home advisor which degree requirement it would fulfill before you apply.",
      "Busca el curso de la institución anfitriona en Transfer Explorer en dirección a tu institución de origen. Antes de solicitar el permiso, pregunta a tu asesor qué requisito cubriría.") },
    permitEligibility: { kind: "advisor", sources: ["permit"], text: l(
      "Check CUNY’s eligibility rules and your home college’s registration requirements. Your registrar can confirm how your enrollment status, GPA and any holds affect your request.",
      "Consulta las reglas de elegibilidad de CUNY y los requisitos de inscripción de tu institución de origen. Registro puede confirmar cómo influyen tu matrícula, tu promedio y cualquier bloqueo.") },
    permitCancel: { kind: "evidence", sources: ["permit"], text: l(
      "If you enrolled at the host college and decide to withdraw, contact both campuses about dropping the registration and cancel the ePermit. Check the academic calendar for deadlines.",
      "Si ya te inscribiste en la institución anfitriona y decides retirarte, comunícate con ambas instituciones para cancelar la inscripción y el ePermit. Consulta los plazos del calendario académico.") },
    equivalency: { kind: "evidence", sources: ["transfer"], text: l(
      "In Transfer Explorer, select the college offering the course and the college receiving the credit. Check the listed equivalency for that direction.",
      "En Transfer Explorer, elige la institución que ofrece el curso y la que recibirá el crédito. Consulta la equivalencia publicada para esa dirección.") },
    recordGuide: { kind: "evidence", sources: ["degree"], text: l(
      "Open DegreeWorks from CUNYfirst Student Center. Review the requirements marked incomplete and check where your completed and in-progress courses appear.",
      "Abre DegreeWorks desde Student Center en CUNYfirst. Revisa los requisitos pendientes y dónde figuran tus cursos completados y en curso.") },
    recordReview: { kind: "advisor", sources: ["degree"], text: l(
      "Ask your advisor which requirement each flagged course can satisfy and whether your audit needs a correction. Bring the affected course codes and requirement names.",
      "Pregunta a tu asesor qué requisito puede cumplir cada curso marcado y si hay que corregir la auditoría. Lleva los códigos de los cursos y los nombres de los requisitos.") },
    classSearch: { kind: "evidence", sources: ["classes"], text: l(
      "Search CUNY Global Class Search by term and college. Open a section to check its published format and meeting schedule, then check availability before registering.",
      "Busca por período e institución en CUNY Global Class Search. Abre una sección para consultar la modalidad y el horario publicados, y comprueba el cupo antes de inscribirte.") },
    rankOrder: { kind: "evidence", origin: "method", sources: ["classes"], text: l(
      "The finder groups matches separately from sections needing confirmation. Within each group it sorts by reported seat status, then by your selected travel measure when available, then by college and course.",
      "El buscador agrupa por separado las coincidencias y las secciones que requieren confirmación. En cada grupo ordena por cupo publicado, luego por la medida de viaje elegida cuando está disponible y después por institución y curso.") },
    rankLimits: { kind: "estimate", sources: ["classes"], text: l(
      "Compare meeting times, delivery format and seat status against your needs. The shared section fields do not establish a ranking score, travel time or guaranteed seat.",
      "Compara los horarios, la modalidad y el cupo con tus necesidades. Los datos compartidos no establecen una puntuación, un tiempo de viaje ni un cupo garantizado.") },
    access: { kind: "advisor", sources: ["classes"], text: l(
      "The step-free filter flags routes and classrooms that need confirmation. Ask the host campus about the route to the listed room before choosing the section.",
      "El filtro de acceso sin escalones señala las rutas y aulas que necesitan confirmación. Consulta con la institución anfitriona la ruta hasta el aula antes de elegir la sección.") },
    general: { kind: "advisor", sources: ["degree", "classes"], text: l(
      "I can help with published CUNY guidance, sections in the finder and your shared degree summary. For an individual academic decision, check the relevant entry with your campus advisor.",
      "Puedo ayudarte con las guías publicadas de CUNY, las secciones del buscador y el resumen de carrera que compartas. Para una decisión académica individual, consulta el dato con tu asesor.") },
  };
  if (!finder || !finder.results.length) {
    facts.finderMissing = { kind: "evidence", sources: ["classes"], text: finder ? l(
      "The shared finder summary contains no sections. Check your term and college or broaden your filters.",
      "El resumen compartido del buscador no contiene secciones. Revisa el período y la institución o amplía los filtros.") : l(
      "There are no shared sections to compare. Run a finder search and turn on summary sharing when you ask about its results.",
      "No hay secciones compartidas para comparar. Haz una búsqueda y activa el envío del resumen al preguntar por los resultados.") };
  } else {
    finder.results.forEach((row, index) => {
      const unknown = l("unreported", "sin datos");
      facts["section" + (index + 1)] = {
        kind: "evidence", origin: "finder", sources: ["classes"], listings: listing(row, index + 1),
        text: l("Result ", "Resultado ") + (index + 1) + " · " + row.code + " · " + row.college + ". " +
          l("Format", "Modalidad") + " — " + (row.format || unknown) + ". " +
          l("Seats", "Cupo") + " — " + (row.seats ?? unknown) + ". " +
          l("Meetings", "Horario") + " — " + (row.meetings.join(", ") || unknown) + "." +
          (row.source ? "" : l(" The summary supplied no verified listing link.", " El resumen no incluye un enlace verificado a la sección.")),
      };
    });
  }
  if (!record) {
    facts.recordMissing = { kind: "evidence", sources: ["degree"], text: l(
      "There is no shared record summary for this answer. Review your record and choose to include its summary if you want to discuss your own credits.",
      "No hay un resumen de expediente compartido para esta respuesta. Revisa tu expediente y elige incluir el resumen si quieres hablar de tus créditos.") };
  } else {
    const recordFact = (text: string, kind: AnswerBlock["kind"] = "evidence"): AnswerBlock =>
      ({ kind, text, origin: "record", sources: ["degree"] });
    if (record.major) facts.major = recordFact(l("Your summary lists this major", "Tu resumen indica esta especialidad") + " — " + record.major + ".");
    if (record.remainingCredits !== null) facts.remaining = recordFact(l(
      "The courses marked as needed in your shared summary total " + record.remainingCredits + " credits. Check your outstanding degree requirements in DegreeWorks.",
      "Los cursos marcados como pendientes en tu resumen suman " + record.remainingCredits + " créditos. Revisa los requisitos pendientes de tu carrera en DegreeWorks."), "estimate");
    if (record.terms !== null) {
      const terms = record.terms;
      facts.terms = recordFact(typeof terms === "number" ? l(
        "Your plan places courses into " + terms + " terms. Courses awaiting review and future availability can change when you finish.",
        "Tu plan distribuye cursos en " + terms + " períodos. Los cursos pendientes de revisión y la oferta futura pueden cambiar tu fecha de finalización.") :
        l("Terms listed in your summary", "Períodos que figuran en tu resumen") + " — " + terms.join(", ") + ".", "estimate");
    }
    if (record.neededCourses.length) facts.needed = recordFact(l("Courses marked as needed", "Cursos marcados como pendientes") + " — " + record.neededCourses.join(", ") + ".");
    if (record.semesterPlan?.length) {
      facts.proposed = recordFact(l("Your proposed course assignments", "Distribución de cursos propuesta") + "\n" +
        record.semesterPlan.map((term) => term.label + " · " + term.credits + l(" credits", " créditos") + " — " + term.courses.join(", ")).join("\n"), "estimate");
      facts.planCheck = recordFact(l(
        "Check prerequisites, course availability and your planned credit load with your advisor before relying on this sequence.",
        "Revisa los prerrequisitos, la oferta de cursos y la carga de créditos con tu asesor antes de decidir la secuencia."), "advisor");
    } else {
      facts.planMissing = recordFact(l(
        "The shared summary contains no course-to-term assignments. Open My degree path to review the proposed semesters.",
        "El resumen compartido no incluye la distribución de cursos por período. Abre Mi carrera para revisar los semestres propuestos."));
    }
    if (record.flaggedCredits !== null) facts.flagged = recordFact(l(
      "Your summary flags " + record.flaggedCredits + " credits for review.",
      "Tu resumen marca " + record.flaggedCredits + " créditos para revisión."));
    facts.recordLimits = recordFact(l(
      "This shared summary can omit details. Check each outstanding requirement in DegreeWorks before planning a graduation term.",
      "Este resumen compartido puede omitir detalles. Revisa cada requisito pendiente en DegreeWorks antes de planificar tu graduación."), "advisor");
  }
  return facts;
}

export function compareSections(request: ChatRequest, left: number, right: number, field: "seats" | "format" | "meetings"): AnswerBlock | null {
  const rows = request.shareContext && request.context?.finder?.results;
  if (!rows || left === right || !rows[left - 1] || !rows[right - 1]) return null;
  const l = choose(request.language);
  const heading = { seats: l("Seat status", "Cupo"), format: l("Delivery format", "Modalidad"), meetings: l("Meeting times", "Horario") }[field];
  function detail(row: Row, position: number) {
    const value = field === "meetings" ? row.meetings.join(", ") : row[field];
    return "#" + position + " " + row.code + " (" + row.college + ") — " +
      (value === "" || value === null ? l("unreported", "sin datos") : value);
  }
  return { kind: "evidence", origin: "finder", sources: ["classes"], listings: [...listing(rows[left - 1], left), ...listing(rows[right - 1], right)],
    text: heading + "\n" + detail(rows[left - 1], left) + "\n" + detail(rows[right - 1], right) };
}

export function sourceLinks(block: AnswerBlock, language: Language) {
  const links: Array<{ title: string; url: string }> = block.sources.map((id) => sources[id]);
  if (Array.isArray(block.listings)) {
    for (const entry of block.listings.slice(0, 2)) {
      if (!entry || !Number.isInteger(entry.position) || entry.position < 1 || entry.position > 8 ||
        !entry.url || listingSource(entry.url) !== entry.url || links.some((link) => link.url === entry.url)) continue;
      links.push({ title: (language === "es" ? "Sección CUNY #" : "CUNY listing #") + entry.position, url: entry.url });
    }
  }
  return links;
}
