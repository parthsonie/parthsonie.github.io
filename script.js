/* Parth Soni — System Blueprint Portfolio (minimal, accessible interactions) */

(function () {
  // 1. Mobile navigation drawer
  const menuToggle = document.getElementById('menu-toggle');
  const mobileNav = document.getElementById('nav-mobile');

  if (menuToggle && mobileNav) {
    const closeMenu = () => {
      mobileNav.classList.remove('is-open');
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.textContent = 'menu';
    };

    menuToggle.addEventListener('click', () => {
      const open = mobileNav.classList.toggle('is-open');
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.textContent = open ? 'close' : 'menu';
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

  // 2. Interactive schematic module maps (connected wire highlighting + ARIA tablist)
  const schematics = {
    encore: {
      client: {
        file: 'frontend/src/pages/CheckoutPage.jsx · CartContext.jsx',
        title: 'React 19 client & 5-step checkout',
        desc: 'Handles JWT auth context, event browsing and filtering, per-user cart drawer, SELF/OTHER attendee details, coupon validation, payment method selection, and order confirmation.',
        note: 'Contract: sends Authorization: Bearer <jwt> and cart items to POST /api/checkout.',
        wires: 'frontend/ → routes/ (HTTP JSON)',
        connected: ['routes'],
        codeLabel: 'POST /api/checkout payload',
        code: `{\n  "items": [{ "eventId": 4, "tickets": 2 }],\n  "bookedFor": "SELF",\n  "couponCode": "SAVE10",\n  "paymentMethod": "UPI"\n}`
      },
      routes: {
        file: 'backend/src/routes/* · middleware/authMiddleware.js',
        title: 'Express routing, JWT & Zod edge gate',
        desc: 'Enforces Bearer JWT authentication (401), ADMIN role checks (403) on event/coupon mutations, and Zod body validation (400) before any controller runs.',
        note: 'Contract: rejects invalid input and unauthorized callers before touching services.',
        wires: 'frontend/ → routes/ → services/',
        connected: ['client', 'services'],
        codeLabel: 'checkoutSchema (Zod)',
        code: `const checkoutSchema = z.object({\n  items: z.array(z.object({\n    eventId: z.number().int().positive(),\n    tickets: z.number().int().min(1).max(10)\n  })).min(1),\n  bookedFor: z.enum(["SELF", "OTHER"]),\n  paymentMethod: z.enum(PAYMENT_METHODS)\n});`
      },
      services: {
        file: 'backend/src/services/checkoutService.js · bookingService.js',
        title: 'Domain rules & typed AppError subclasses',
        desc: 'Merges duplicate cart lines, validates 10-digit Indian mobile numbers, enforces coupon windows and usage limits, computes totals server-side, and guards owner-only cancellations.',
        note: 'Decision: repositories injected via constructor so unit tests run cleanly in Vitest.',
        wires: 'routes/ → services/ → repositories/',
        connected: ['routes', 'repos'],
        codeLabel: 'normalizeIndianPhone()',
        code: `const cleaned = String(rawPhone || "")\n  .replace(/[\\s-]/g, "")\n  .replace(/^\\+91/, "");\nif (!/^[6-9]\\d{9}$/.test(cleaned)) {\n  throw new ValidationError(\n    "Enter a valid 10-digit mobile number."\n  );\n}`
      },
      repos: {
        file: 'backend/src/repositories/orderRepository.js',
        title: 'Deadlock-safe Prisma transaction layer',
        desc: 'Sorts cart items by eventId so concurrent multi-event checkouts lock rows consistently. Uses conditional updateMany (seatsAvailable >= tickets) inside prisma.$transaction.',
        note: 'Decision: Order, OrderItems, Bookings & CouponRedemption commit or roll back together.',
        wires: 'services/ → repositories/ → mysql',
        connected: ['services', 'mysql'],
        codeLabel: 'atomic seat decrement',
        code: `const sorted = [...items].sort(\n  (a, b) => a.eventId - b.eventId\n);\nawait tx.event.updateMany({\n  where: {\n    id: item.eventId,\n    seatsAvailable: { gte: item.tickets }\n  },\n  data: { seatsAvailable: { decrement: item.tickets } }\n});`
      },
      mysql: {
        file: 'backend/prisma/schema.prisma',
        title: 'MySQL 8.4 schema (7 relational models)',
        desc: 'User, Event, Booking, Order, OrderItem, Coupon, and CouponRedemption with unique eventCode, unique order redemption, indexed FKs, and priceAtBooking / couponCodeSnapshot.',
        note: 'Decision: integer money units avoid floating-point rounding drift.',
        wires: 'repositories/ → MySQL 8.4 (Prisma)',
        connected: ['repos'],
        codeLabel: 'CouponRedemption model',
        code: `model CouponRedemption {\n  id         Int      @id @default(autoincrement())\n  couponId   Int\n  userId     Int\n  orderId    Int      @unique\n  redeemedAt DateTime @default(now())\n  @@index([couponId, userId])\n}`
      }
    },
    parkwise: {
      validation: {
        file: 'validations/authSchema.js · Routes/Route.js',
        title: 'Joi request validation on registration',
        desc: 'validateRegister runs ahead of Register, checking first_name length, email format, and password complexity (upper, lower, number, symbol, 6–20 chars) with abortEarly: false.',
        note: 'Next step: add Joi schemas for /Login and parking lot/slot mutations.',
        wires: 'POST /Register → Joi → Auth controller',
        connected: ['auth'],
        codeLabel: 'validateRegister (Joi)',
        code: `const Register = joi.object({\n  first_name: joi.string().min(3).max(30).required(),\n  email: joi.string().email().required(),\n  password: joi.string().pattern(PASSWORD_REGEX)\n    .min(6).max(20).required()\n});`
      },
      auth: {
        file: 'Controllers/Authentication.js · Middleware/auth.js',
        title: 'bcryptjs hashing & JWT verifyToken middleware',
        desc: 'Register rejects duplicate emails (409) and hashes passwords with bcryptjs (10 rounds). Login signs a 1-hour JWT. Middleware/auth.js parses Bearer tokens and handles 401/403.',
        note: 'Status: verifyToken is implemented and imported in Routes/Route.js, not yet wired onto lot/slot write routes.',
        wires: 'validation → auth/jwt → crud',
        connected: ['validation', 'crud'],
        codeLabel: 'verifyToken middleware',
        code: `const token = authHeader && authHeader.split(" ")[1];\nif (!token) {\n  return res.status(401).json({\n    message: "Access denied. No token provided."\n  });\n}\njwt.verify(token, SECRET, (err, decoded) => {\n  if (err) return res.status(403)...\n  req.user = decoded; next();\n});`
      },
      crud: {
        file: 'Controllers/Operations.js · Slotoperations.js',
        title: 'Parking lot & slot CRUD endpoints',
        desc: 'GET/POST/PUT/DELETE endpoints for lots and lookup/create routes for individual parking slots. Checks row existence prior to update/delete and returns explicit 404/201/400 statuses.',
        note: 'Decision: explicit status codes per branch simplify frontend and Postman checks.',
        wires: 'auth → crud → mysql2 pool',
        connected: ['auth', 'pool'],
        codeLabel: 'Express route table',
        code: `POST   /Register         (Joi -> Register)\nPOST   /Login            (Login -> JWT)\nGET    /get-lots         POST   /add-lot\nPUT    /update-lot/:id   DELETE /delete-lot/:id\nGET    /get-slots        GET    /get-slot/:id\nPOST   /add-slot`
      },
      pool: {
        file: 'Routes/lib/db.js · db.sql',
        title: 'mysql2 connection pool & relational schema',
        desc: 'Configures mysql.createPool (connectionLimit: 10) and uses parameterized ? placeholders everywhere. Tables: users, parking_lots, slots with UNIQUE (lot_id, slot_name) and CASCADE FK.',
        note: 'Decision: parameterized queries keep user input out of raw SQL strings.',
        wires: 'crud → mysql2 pool → MySQL',
        connected: ['crud'],
        codeLabel: 'db.sql (slots)',
        code: `CREATE TABLE IF NOT EXISTS slots (\n  id INT AUTO_INCREMENT PRIMARY KEY,\n  lot_id INT NOT NULL,\n  slot_name VARCHAR(20) NOT NULL,\n  status ENUM('available','occupied','reserved'),\n  UNIQUE KEY unique_lot_slot (lot_id, slot_name),\n  FOREIGN KEY (lot_id) REFERENCES parking_lots(id)\n    ON DELETE CASCADE ON UPDATE CASCADE\n);`
      }
    }
  };

  document.querySelectorAll('[data-schematic]').forEach((container) => {
    const key = container.dataset.schematic;
    const data = schematics[key];
    if (!data) return;

    const nodes = Array.from(container.querySelectorAll('[role="tab"]'));
    const fileEl = container.querySelector('[data-slot="file"]');
    const titleEl = container.querySelector('[data-slot="title"]');
    const descEl = container.querySelector('[data-slot="desc"]');
    const noteEl = container.querySelector('[data-slot="note"]');
    const wiresEl = container.querySelector('[data-slot="wires"]');
    const codeLabelEl = container.querySelector('[data-slot="codeLabel"]');
    const codeEl = container.querySelector('[data-slot="code"]');

    function selectNode(node, focusIt = false) {
      const id = node.dataset.node;
      const entry = data[id];
      if (!entry) return;

      nodes.forEach((n) => {
        const isSelf = n === node;
        const isConn = entry.connected.includes(n.dataset.node);
        n.setAttribute('aria-selected', String(isSelf));
        n.classList.toggle('is-connected', isConn);
        n.tabIndex = isSelf ? 0 : -1;
      });

      fileEl.textContent = entry.file;
      titleEl.textContent = entry.title;
      descEl.textContent = entry.desc;
      noteEl.textContent = entry.note;
      wiresEl.textContent = entry.wires;
      codeLabelEl.textContent = entry.codeLabel;
      codeEl.textContent = entry.code;

      if (focusIt) node.focus();
    }

    nodes.forEach((node, idx) => {
      node.addEventListener('click', () => selectNode(node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          selectNode(nodes[(idx + 1) % nodes.length], true);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          selectNode(nodes[(idx - 1 + nodes.length) % nodes.length], true);
        } else if (e.key === 'Home') {
          e.preventDefault();
          selectNode(nodes[0], true);
        } else if (e.key === 'End') {
          e.preventDefault();
          selectNode(nodes[nodes.length - 1], true);
        }
      });
    });

    const initial = nodes.find((n) => n.getAttribute('aria-selected') === 'true') || nodes[0];
    if (initial) selectNode(initial);
  });

  // 3. One-click copy email
  const copyBtn = document.getElementById('copy-email-btn');
  const copyStatus = document.getElementById('copy-email-status');
  const EMAIL = 'parthsonie@gmail.com';

  if (copyBtn && copyStatus) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(EMAIL);
      } catch {
        const input = document.createElement('input');
        input.value = EMAIL;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        input.remove();
      }
      copyStatus.textContent = 'copied: parthsonie@gmail.com';
      copyBtn.textContent = 'Copied';
      setTimeout(() => {
        copyBtn.textContent = 'Copy email';
      }, 2500);
    });
  }
})();
