import "@angular/compiler";
import { bootstrapApplication } from "@angular/platform-browser";

import { DocsAppComponent } from "./app/docs-app.component.js";

bootstrapApplication(DocsAppComponent).catch((error: unknown) => {
  console.error(error);
});
