import type { Destination, FallbackReason, Language, Provider } from "@/lib/copilot/contracts";

export const words = (language: Language) => (english: string, spanish: string) => language === "es" ? spanish : english;

export function destinationName(path: Destination, language: Language) {
  const l = words(language);
  return {
    "/": l("Overview", "Inicio"), "/degree": l("My degree path", "Mi carrera"),
    "/finder": l("Course finder", "Buscador de cursos"), "/plan": l("Saved semester", "Semestre guardado"),
    "/pathways": l("Transfer pathways", "Rutas de transferencia"), "/mobility": l("Commute & access", "Transporte y acceso"),
    "/epermit": l("ePermit guide", "Guía de ePermit"), "/sources": l("Sources & privacy", "Fuentes y privacidad"),
  }[path];
}

export function fallbackLabel(reason: FallbackReason | undefined, provider: Provider | null, language: Language) {
  const l = words(language);
  switch (reason) {
    case "unconfigured": return l("No model is configured.", "No hay un modelo configurado.");
    case "unusable": return l("The model returned an unusable answer.", "La respuesta del modelo no se pudo verificar.");
    case "busy": return l("The model is busy.", "El modelo está ocupado.");
    case "connection": return l("The assistant server could not be reached.", "No se pudo contactar con el servidor del asistente.");
    default: return (provider ?? l("The model", "El modelo")) + l(" is unavailable.", " no está disponible.");
  }
}
