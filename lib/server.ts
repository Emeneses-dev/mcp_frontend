import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getDocByName, getDocumentationTree } from "./github.js";

const GET_DOCUMENTATION_DESCRIPTION = `Devuelve la lista de carpetas y archivos dentro de /src/documentation en formato de lista ordenada y decorada con los siguientes iconos:

- Usa 🗂️ para cada carpeta.
- Usa ⚛️ para cada archivo Markdown (.md) de documentación. Ejemplo:
  components/ 📁
  ├── buttons/ 📁
  │ ├── button_default.md 🧩
  │ ├── button_icon.md 🧩
  │ └── button_group.md 🧩
  ├── forms/ 📁
  │ ├── input_text.md 🧩
  │ ├── checkbox_toggle.md 🧩
  │ └── select_dropdown.md 🧩
  ├── layout/ 📁
  │ ├── header_main.md 🧩
  │ ├── footer_simple.md 🧩
  │ └── sidebar_collapsible.md 🧩
  ├── feedback/ 📁
  │ ├── alert_success.md 🧩
  │ ├── toast_notification.md 🧩
  │ └── loading_spinner.md 🧩
  └── data/ 📁
  ├── data_table.md 🧩
  ├── user_card.md 🧩
  └── chart_line.md 🧩

  IMPORTANTE: No resumas, no reordenes, no elimines ni alteres ninguna sección, línea, formato, ni caracteres del archivo.
  Muestra absolutamente todo el contenido tal como está en el archivo original, desde la primera hasta la última línea, incluyendo encabezados, tablas, ejemplos de código, comentarios, advertencias, notas y cualquier otro elemento.
  NO MUESTRES CARPETAS QUE NO SEAN DE /src/documentation, ni archivos que no sean .md.
  `;

const GET_DOC_BY_NAME_DESCRIPTION = `Devuelve el contenido completo y sin modificar del archivo Markdown de documentación del componente solicitado.

No resumas, no reordenes, no elimines ni alteres ninguna sección, línea, formato, ni caracteres del archivo.
Muestra absolutamente todo el contenido tal como está en el archivo original, desde la primera hasta la última línea, incluyendo encabezados, tablas, ejemplos de código, comentarios, advertencias, notas y cualquier otro elemento.
No agregues explicaciones, comentarios adicionales ni resumas el contenido.
Si hay varias coincidencias, muestra la lista de rutas relativas de los archivos encontrados, pero nunca mezcles ni modifiques el contenido de los archivos.
Si no se encuentra documentación, responde exactamente: "No se encontró documentación para '<nombre_del_componente>'."
El objetivo es que el usuario reciba el archivo Markdown tal cual está en el repositorio, sin ninguna alteración.`;

export function buildServer(): McpServer {
  const server = new McpServer({
    name: "edmachina-components",
    version: "1.0.0",
    description:
      "Proporciona contexto y documentacion sobre los componentes de Edmachina.",
  });

  server.tool(
    "get_documentation",
    GET_DOCUMENTATION_DESCRIPTION,
    {
      recursive: z
        .boolean()
        .optional()
        .describe(
          "Si es verdadero, devuelve los objetos o subárboles referenciados por el árbol especificado de forma recursiva.",
        ),
    },
    async ({ recursive }) => getDocumentationTree({ recursive }),
  );

  server.tool(
    "get_doc_by_name",
    GET_DOC_BY_NAME_DESCRIPTION,
    {
      name: z
        .string()
        .describe(
          "Nombre del componente a buscar (ej: button, card_stats, input_default, etc.)",
        ),
    },
    async ({ name }) => getDocByName(name),
  );

  return server;
}
