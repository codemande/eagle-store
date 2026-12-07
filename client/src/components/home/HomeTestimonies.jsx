import { FaQuoteLeft } from "react-icons/fa";
import { Sprout } from "lucide-react";
import "./styles/HomeTestimonies.css";

// Sample testimonials for this demo store (the people and quotes are
// illustrative). Swap in real ones as customers send them.
const TESTIMONIALS = [
  {
    className: "homeTestimonies-first",
    quote:
      "My Zen Bamboo Grove arrived wrapped like a gift, with a care card that actually helped. Six weeks on it has two new shoots and my living room feels calmer.",
    name: "Sofia R.",
    detail: "Bought Zen Bamboo Grove",
    image: "/images/home/testimony1.webp",
    width: 600,
    height: 400,
  },
  {
    className: "homeTestimonies-second",
    quote:
      "I kill plants, honestly. The team answered my watering question within a day and the Starlight Succulent is still thriving on my windowsill. Checkout took two minutes.",
    name: "Marco T.",
    detail: "Bought Starlight Succulent",
    image: "/images/home/testimony2.jpg",
    width: 612,
    height: 406,
  },
  {
    className: "homeTestimonies-third",
    quote:
      "Ordered a Silver Mist for the office. It came healthy, well potted and exactly like the photo. Already planning the next one.",
    name: "Daniel K.",
    detail: "Bought Silver Mist",
    image: "/images/home/testimony3.jpg",
    width: 612,
    height: 408,
  },
];

function HomeTestimonies() {
  return(
    <div className="homeTestimonies-container">

      <div className="homeTestimonies-content">

        <div className="homeTestimonies-title">
          <h2 className="homeTestimonies-title-h2">What Our Customers Say</h2>
          <p className="homeTestimonies-title-p">
            Discover why plant lovers keep coming back to Eagle Store.
          </p>
          <p className="homeTestimonies-note"><Sprout size={15} strokeWidth={2} aria-hidden="true" /> Sample stories from our demo store</p>
        </div>

        {TESTIMONIALS.map((t) => (
          <figure key={t.name} className={`${t.className} homeTestimonies-card`}>
            <FaQuoteLeft className="homeTestimonies-quote" aria-hidden="true" />
            <blockquote className="homeTestimonies-p">{t.quote}</blockquote>
            <figcaption>
              <img src={t.image} alt={`${t.name}, Eagle Store customer`} className="homeTestimonies-img" loading="lazy" decoding="async" width={t.width} height={t.height} />
              <p className="homeTestimonies-name">{t.name}</p>
              <p className="homeTestimonies-detail">{t.detail}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}

export default HomeTestimonies;
