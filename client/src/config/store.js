// Store details shown on the site (contact page and anywhere else).
// Eagle Store is a demo shop, so these are intentional placeholders:
// 555-01xx numbers are reserved for fiction, and ".example" is a reserved
// domain, so nobody real is ever reached. Change them here in one place
// if the shop gets a real phone, address or inbox.
export const STORE_CONTACT = {
  phone: "+1 (555) 014-2273",
  email: "hello@eaglestore.example",
  address: "120 Greenhouse Lane, Springfield, USA",
  hours: "Mon to Fri, 9am to 5pm",
  noteTitle: "A demo store, grown with care",
  note: "The phone, email and address here are placeholders. The message form is real, so your note reaches our team.",
};

// Social profiles. There are no real accounts yet, so each icon explains
// that on hover or keyboard focus instead of opening a page. Add a url to
// make an icon a real link.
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
