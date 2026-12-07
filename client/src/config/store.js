// Demo placeholders: 555-01xx numbers and the .example domain are reserved and reach no one.
export const STORE_CONTACT = {
  phone: "+1 (555) 014-2273",
  email: "hello@eaglestore.example",
  address: "120 Greenhouse Lane, Springfield, USA",
  hours: "Mon to Fri, 9am to 5pm",
  noteTitle: "A demo store, grown with care",
  note: "The phone, email and address here are placeholders. The message form is real, so your note reaches our team.",
};

// Icons with an empty url show a tooltip instead of linking.
export const SOCIAL_LINKS = [
  { id: "facebook", name: "Facebook", url: "" },
  { id: "instagram", name: "Instagram", url: "" },
  { id: "youtube", name: "YouTube", url: "" },
  { id: "pinterest", name: "Pinterest", url: "" },
  { id: "x", name: "X (Twitter)", url: "" },
];

export const socialLabel = (social) =>
  social.url
    ? `Follow Eagle Store on ${social.name}`
    : `Eagle Store on ${social.name}: coming soon (demo link)`;
