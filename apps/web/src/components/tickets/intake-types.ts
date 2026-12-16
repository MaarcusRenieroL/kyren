export type FieldType = "name" | "email" | "text" | "longtext" | "choice";

export type DraftField = {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  options: string;
};

export type Draft = {
  id?: string;
  name: string;
  description: string;
  enabled: boolean;
  fields: DraftField[];
};

export type Form = {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  token: string;
  fields: {
    id?: string;
    label: string;
    type: FieldType;
    required: boolean;
    options?: string[];
  }[];
};

export const typeWords: Record<FieldType, string> = {
  name: "Requester name",
  email: "Requester email",
  text: "Short text (the subject)",
  longtext: "Long text",
  choice: "Choice",
};

export const blank = (): Draft => ({
  name: "",
  description: "",
  enabled: true,
  fields: [
    { id: "f1", label: "Your name", type: "name", required: true, options: "" },
    {
      id: "f2",
      label: "Your email",
      type: "email",
      required: true,
      options: "",
    },
    {
      id: "f3",
      label: "What is this about?",
      type: "text",
      required: true,
      options: "",
    },
    {
      id: "f4",
      label: "Details",
      type: "longtext",
      required: false,
      options: "",
    },
  ],
});
