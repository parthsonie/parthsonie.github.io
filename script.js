/* Parth Soni Portfolio — minimal, accessible interactions (no tracking, no bloat) */

(function () {
  // 1. Mobile navigation drawer
  const menuToggle = document.getElementById('menu-toggle');
  const mobileNav = document.getElementById('nav-mobile');

  if (menuToggle && mobileNav) {
    const closeMenu = () => {
      mobileNav.classList.remove('is-open');
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.textContent = 'Menu';
    };

    menuToggle.addEventListener('click', () => {
      const open = mobileNav.classList.toggle('is-open');
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.textContent = open ? 'Close' : 'Menu';
    });

    mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileNav.classList.contains('is-open')) {
        closeMenu();
        menuToggle.focus();
      }
    });
  }

  // 2. Interactive Request Lifecycle Trace tabs (accessible ARIA tablist + arrow keys)
  const traces = {
    encore: {
      ui: {
        file: 'frontend/src/pages/CheckoutPage.jsx · CartContext.jsx',
        title: '5-step checkout and per-user cart',
        desc: 'Users browse and filter upcoming events, collect tickets in a per-user cart drawer, pick SELF or OTHER attendee details, optionally apply a coupon, choose a payment method, and submit one checkout payload.',
        note: 'Decision: Scope cart state per authenticated user so switching accounts never leaks items.',
        codeLabel: 'Request payload',
        code: `POST /api/checkout\nAuthorization: Bearer <jwt>\n{\n  "items": [{ "eventId": 4, "tickets": 2 }],\n  "bookedFor": "SELF",\n  "couponCode": "SAVE10",\n  "paymentMethod": "UPI"\n}`
      },
      route: {
        file: 'backend/src/routes/checkoutRoutes.js · authMiddleware.js',
        title: 'JWT verification and Zod request validation',
        desc: 'Before controllers run, authenticate verifies the Bearer token and attaches req.user ({ userId, role }). validateBody enforces Zod schemas for ticket bounds, attendee shape, and allowed payment enums.',
        note: 'Decision: Reject malformed input (400) and unauthorized roles (401/403) at the route edge.',
        codeLabel: 'checkoutSchema (Zod)',
        code: `const checkoutSchema = z.object({\n  items: z.array(z.object({\n    eventId: z.number().int().positive(),\n    tickets: z.number().int().min(1).max(10)\n  })).min(1),\n  bookedFor: z.enum(["SELF", "OTHER"]),\n  paymentMethod: z.enum(PAYMENT_METHODS)\n});`
      },
      service: {
        file: 'backend/src/services/checkoutService.js · errors/AppError.js',
        title: 'Business rules isolated from HTTP and SQL',
        desc: 'Merges duplicate event lines, normalizes 10-digit Indian mobile numbers, validates coupon windows and usage limits, recalculates totals server-side, and throws typed AppError subclasses (400/403/404/409).',
        note: 'Decision: Constructor-inject repositories so business rules stay unit-testable with Vitest.',
        codeLabel: 'normalizeIndianPhone()',
        code: `const cleaned = String(rawPhone || "")\n  .replace(/[\\s-]/g, "")\n  .replace(/^\\+91/, "");\nif (!/^[6-9]\\d{9}$/.test(cleaned)) {\n  throw new ValidationError(\n    "Enter a valid 10-digit mobile number."\n  );\n}`
      },
      repo: {
        file: 'backend/src/repositories/orderRepository.js',
        title: 'Deadlock-safe atomic transaction',
        desc: 'Sorts cart items by eventId so concurrent multi-event checkouts lock rows consistently. Uses conditional updateMany (seatsAvailable >= tickets) inside prisma.$transaction before inserting Order, OrderItems, Bookings, and CouponRedemption.',
        note: 'Decision: One database transaction guarantees partial failures roll back every write.',
        codeLabel: 'createConfirmedOrderAndBookings()',
        code: `const sorted = [...items].sort(\n  (a, b) => a.eventId - b.eventId\n);\nawait tx.event.updateMany({\n  where: {\n    id: item.eventId,\n    seatsAvailable: { gte: item.tickets }\n  },\n  data: { seatsAvailable: { decrement: item.tickets } }\n});`
      },
      db: {
        file: 'backend/prisma/schema.prisma',
        title: 'Normalized MySQL 8.4 schema (7 models)',
        desc: 'Stores User, Event, Booking, Order, OrderItem, Coupon, and CouponRedemption with foreign keys, indexed lookups, unique event codes, and priceAtBooking / couponCodeSnapshot fields so historical receipts stay immutable.',
        note: 'Decision: Store prices as integer units to avoid floating-point rounding drift.',
        codeLabel: 'CouponRedemption model',
        code: `model CouponRedemption {\n  id        Int      @id @default(autoincrement())\n  couponId  Int\n  userId    Int\n  orderId   Int      @unique\n  redeemedAt DateTime @default(now())\n  @@index([couponId, userId])\n}`
      }
    },
    parkwise: {
      validation: {
        file: 'validations/authSchema.js · Routes/Route.js',
        title: 'Joi request validation on registration',
        desc: 'POST /Register runs validateRegister before reaching the controller. It enforces name length, email format, and a strict password policy (upper, lower, number, special character, 6–20 chars) with abortEarly: false so clients get all errors at once.',
        note: 'Next step: Add Joi schemas for /Login, lot creation/updates, and slot creation.',
        codeLabel: 'validateRegister (Joi)',
        code: `const Register = joi.object({\n  first_name: joi.string().min(3).max(30).required(),\n  email: joi.string().email().required(),\n  password: joi.string().pattern(PASSWORD_REGEX)\n    .min(6).max(20).required()\n});`
      },
      auth: {
        file: 'Controllers/Authentication.js · Middleware/auth.js',
        title: 'bcryptjs hashing and JWT middleware',
        desc: 'Register checks for duplicate email (409) and stores a bcryptjs hash (salt rounds 10). Login verifies the hash and signs a 1-hour JWT. Middleware/auth.js implements verifyToken to parse Bearer tokens and reject missing (401) or invalid (403) tokens.',
        note: 'Status note: verifyToken is implemented and imported in Routes/Route.js, not yet wired onto lot/slot mutation routes.',
        codeLabel: 'verifyToken middleware',
        code: `const token = authHeader && authHeader.split(" ")[1];\nif (!token) {\n  return res.status(401).json({\n    message: "Access denied. No token provided."\n  });\n}\njwt.verify(token, SECRET, (err, decoded) => {\n  if (err) return res.status(403)...\n  req.user = decoded; next();\n});`
      },
      controllers: {
        file: 'Controllers/Operations.js · Slotoperations.js',
        title: 'Parking lot and slot CRUD endpoints',
        desc: 'Exposes GET/POST/PUT/DELETE routes for parking lots (/get-lots, /add-lot, /update-lot/:id, /delete-lot/:id) and slot lookups/creation (/get-slots, /get-slot/:id, /add-slot). Checks record existence before updates/deletes and returns 404 when missing.',
        note: 'Decision: Return explicit HTTP status codes (201, 400, 404, 409) for each branch.',
        codeLabel: 'Express route map',
        code: `POST   /Register         (Joi -> Register)\nPOST   /Login            (Login -> JWT)\nGET    /get-lots         POST   /add-lot\nPUT    /update-lot/:id   DELETE /delete-lot/:id\nGET    /get-slots        GET    /get-slot/:id\nPOST   /add-slot`
      },
      pool: {
        file: 'Routes/lib/db.js · db.sql',
        title: 'mysql2 connection pool and parameterized SQL',
        desc: 'Uses mysql.createPool with connectionLimit: 10 and parameterized placeholders (?) across all queries. The relational schema defines users, parking_lots, and slots with a unique (lot_id, slot_name) constraint and ON DELETE CASCADE foreign key.',
        note: 'Decision: Use parameterized queries everywhere to keep user input out of raw SQL strings.',
        codeLabel: 'db.sql (slots table)',
        code: `CREATE TABLE IF NOT EXISTS slots (\n  id INT AUTO_INCREMENT PRIMARY KEY,\n  lot_id INT NOT NULL,\n  slot_name VARCHAR(20) NOT NULL,\n  status ENUM('available','occupied','reserved'),\n  UNIQUE KEY unique_lot_slot (lot_id, slot_name),\n  FOREIGN KEY (lot_id) REFERENCES parking_lots(id)\n    ON DELETE CASCADE ON UPDATE CASCADE\n);`
      }
    }
  };

  document.querySelectorAll('[data-trace]').forEach((container) => {
    const key = container.dataset.trace;
    const data = traces[key];
    if (!data) return;

    const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
    const fileEl = container.querySelector('[data-slot="file"]');
    const titleEl = container.querySelector('[data-slot="title"]');
    const descEl = container.querySelector('[data-slot="desc"]');
    const noteEl = container.querySelector('[data-slot="note"]');
    const codeLabelEl = container.querySelector('[data-slot="codeLabel"]');
    const codeEl = container.querySelector('[data-slot="code"]');

    function selectTab(tab, focusTab = false) {
      const layer = tab.dataset.layer;
      const entry = data[layer];
      if (!entry) return;

      tabs.forEach((t) => {
        const active = t === tab;
        t.setAttribute('aria-selected', String(active));
        t.tabIndex = active ? 0 : -1;
      });

      fileEl.textContent = entry.file;
      titleEl.textContent = entry.title;
      descEl.textContent = entry.desc;
      noteEl.textContent = entry.note;
      codeLabelEl.textContent = entry.codeLabel;
      codeEl.textContent = entry.code;

      if (focusTab) tab.focus();
    }

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => selectTab(tab));
      tab.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const dir = e.key === 'ArrowRight' ? 1 : -1;
          const next = (idx + dir + tabs.length) % tabs.length;
          selectTab(tabs[next], true);
        } else if (e.key === 'Home') {
          e.preventDefault();
          selectTab(tabs[0], true);
        } else if (e.key === 'End') {
          e.preventDefault();
          selectTab(tabs[tabs.length - 1], true);
        }
      });
    });

    const initial = tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];
    if (initial) selectTab(initial);
  });

  // 3. One-click copy email button with accessible live feedback
  const copyBtn = document.getElementById('copy-email-btn');
  const copyStatus = document.getElementById('copy-email-status');
  const EMAIL = 'parthsonie@gmail.com';

  if (copyBtn && copyStatus) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(EMAIL);
        copyStatus.textContent = 'Copied parthsonie@gmail.com to clipboard.';
      } catch {
        const input = document.createElement('input');
        input.value = EMAIL;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        input.remove();
        copyStatus.textContent = 'Copied parthsonie@gmail.com to clipboard.';
      }
      copyBtn.textContent = 'Email copied';
      setTimeout(() => {
        copyBtn.textContent = 'Copy email';
      }, 2500);
    });
  }
})();
