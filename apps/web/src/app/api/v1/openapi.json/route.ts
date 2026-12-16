export const dynamic = "force-static";

const openApiSpec = {
  openapi: "3.1.0",
  info: {
    title: "Kyren REST API",
    version: "1.0.0",
    description:
      "Programmatic API for Kyren organizations using zk_live_ bearer API keys.",
  },
  servers: [{ url: "/api/v1" }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        description: "Organization API key (zk_live_...)",
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    "/projects": {
      get: {
        summary: "List visible projects",
        responses: { "200": { description: "Array of projects" } },
      },
    },
    "/tasks": {
      get: {
        summary: "List visible tasks",
        responses: { "200": { description: "Array of tasks" } },
      },
    },
    "/docs": {
      get: {
        summary: "List visible docs",
        responses: { "200": { description: "Array of docs" } },
      },
    },
    "/tickets": {
      get: {
        summary: "List visible support tickets",
        responses: { "200": { description: "Array of tickets" } },
      },
    },
  },
};

export function GET() {
  return Response.json(openApiSpec);
}
