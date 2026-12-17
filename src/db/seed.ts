import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  aiPromptConfigs,
  codingQuestions,
  dailyChallenges,
  interviewQuestions,
  questionCategories,
  questionTopics,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      console.error('Seed error:', err);
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existingCats = await db.select({ count: sql<number>`count(*)::int` }).from(questionCategories);
  if ((existingCats[0]?.count ?? 0) === 0) {
    const subjects = [
      {
        name: 'Python',
        slug: 'python',
        description: 'Core Python syntax, data structures, OOP, decorators, exception handling, and scripting.',
        topics: [
          {
            name: 'Functions, Closures & Decorators',
            difficulty: 'Medium',
            summary: 'First-class functions, lexical scoping, and reusable wrapper patterns.',
            learningContent:
              'In Python, functions are first-class objects that can be passed as arguments and returned from other functions. Closures remember variables from enclosing scopes even after the outer function finishes. Decorators leverage closures (@decorator syntax) to wrap behavior cleanly without modifying source logic, commonly used for logging, authentication checks, and caching.',
          },
          {
            name: 'Object-Oriented Programming & Dunder Methods',
            difficulty: 'Medium',
            summary: 'Classes, inheritance, MRO, polymorphism, and special methods.',
            learningContent:
              'Python supports multiple inheritance resolved via C3 linearization (Method Resolution Order). Special methods like __init__, __repr__, __eq__, and __enter__/__exit__ allow custom classes to integrate natively with built-in operations and context managers.',
          },
        ],
      },
      {
        name: 'Linux',
        slug: 'linux',
        description: 'Shell commands, permissions, processes, systemd, logs, and system administration.',
        topics: [
          {
            name: 'File Permissions, Users & Processes',
            difficulty: 'Easy',
            summary: 'chmod, chown, ps, top, kill signals, and process states.',
            learningContent:
              'Linux enforces discretionary access control using owner, group, and other permission bits (r=4, w=2, x=1). Processes transition through Running, Sleeping, Stopped, and Zombie states. Tools like ps aux, top, lsof, and systemctl help administrators inspect resource usage and troubleshoot hung services.',
          },
          {
            name: 'Logs & System Troubleshooting',
            difficulty: 'Medium',
            summary: 'journalctl, /var/log, grep/awk pipelines, and disk diagnostics.',
            learningContent:
              'Diagnosing production issues relies on inspecting /var/log/syslog, /var/log/auth.log, or systemd journalctl -u service. Combining df -h (disk space), free -m (memory), and ss -tulnp (open sockets) rapidly isolates resource bottlenecks.',
          },
        ],
      },
      {
        name: 'Computer Networks',
        slug: 'computer-networks',
        description: 'OSI & TCP/IP models, DNS, DHCP, HTTP/HTTPS, subnetting, routing, and firewalls.',
        topics: [
          {
            name: 'TCP vs UDP & Three-Way Handshake',
            difficulty: 'Easy',
            summary: 'Reliable connection-oriented streams versus low-latency datagrams.',
            learningContent:
              'TCP establishes reliable connections via SYN, SYN-ACK, ACK, guaranteeing ordered delivery, congestion control, and retransmissions. UDP is connectionless with minimal header overhead, ideal for DNS queries, VoIP, and real-time media streaming.',
          },
          {
            name: 'DNS, HTTP/HTTPS & TLS Handshake',
            difficulty: 'Medium',
            summary: 'How domain resolution and encrypted web requests work end-to-end.',
            learningContent:
              'When you visit a URL, the resolver checks local cache, queries root/TLD/authoritative DNS servers to get an IP, establishes a TCP connection, negotiates TLS certificates and symmetric session keys, and exchanges encrypted HTTP messages.',
          },
        ],
      },
      {
        name: 'Cybersecurity',
        slug: 'cybersecurity',
        description: 'CIA Triad, OWASP Top 10, cryptography, SIEM/SOC, CVE/CVSS, and incident response.',
        topics: [
          {
            name: 'CIA Triad, Hashing & Encryption',
            difficulty: 'Easy',
            summary: 'Confidentiality, Integrity, Availability, symmetric/asymmetric crypto, and salted hashes.',
            learningContent:
              'Confidentiality prevents unauthorized disclosure (encryption), Integrity ensures data is unaltered (HMAC, SHA-256), and Availability keeps systems reachable (redundancy, DDoS mitigation). Passwords must be hashed with slow salted KDFs like Argon2 or bcrypt—never plain SHA-256 or reversible encryption.',
          },
          {
            name: 'OWASP Top 10 & Incident Response',
            difficulty: 'Medium',
            summary: 'SQL Injection, XSS, Broken Access Control, SIEM triage, and containment.',
            learningContent:
              'Prevent SQL injection with parameterized queries, XSS with context-aware escaping and CSP, and Broken Access Control via server-side ownership checks. During an incident, follow Preparation -> Detection & Analysis -> Containment, Eradication & Recovery -> Post-Incident Lessons.',
          },
        ],
      },
      {
        name: 'Java',
        slug: 'java',
        description: 'JVM internals, OOP, Collections Framework, concurrency, and Spring fundamentals.',
        topics: [
          {
            name: 'JVM Memory & Garbage Collection',
            difficulty: 'Medium',
            summary: 'Heap generations, stack frames, classloaders, and GC algorithms.',
            learningContent:
              'Each thread gets its own JVM Stack for primitive locals and references, while objects reside on the shared Heap divided into Young (Eden, Survivor) and Old generations. Modern collectors like G1GC and ZGC minimize stop-the-world pauses.',
          },
        ],
      },
      {
        name: 'C',
        slug: 'c',
        description: 'Pointers, manual memory management, structs, and systems programming.',
        topics: [
          {
            name: 'Pointers & Memory Layout',
            difficulty: 'Medium',
            summary: 'Stack vs heap allocation, pointer arithmetic, and avoiding dangling pointers.',
            learningContent:
              'A C program memory layout consists of Text, Data, BSS, Heap, and Stack segments. Dynamic allocations via malloc/calloc live on the Heap until explicitly freed; failing to free causes leaks, while dereferencing freed memory causes undefined behavior.',
          },
        ],
      },
      {
        name: 'C++',
        slug: 'cpp',
        description: 'STL containers, RAII, smart pointers, templates, and move semantics.',
        topics: [
          {
            name: 'RAII & Smart Pointers',
            difficulty: 'Medium',
            summary: 'unique_ptr, shared_ptr, weak_ptr, and deterministic resource cleanup.',
            learningContent:
              'Resource Acquisition Is Initialization (RAII) binds resource lifetimes to object scope. std::unique_ptr enforces sole ownership with zero overhead, while std::shared_ptr tracks reference counts (use std::weak_ptr to break cyclic references).',
          },
        ],
      },
      {
        name: 'Artificial Intelligence',
        slug: 'artificial-intelligence',
        description: 'Search algorithms, knowledge representation, LLMs, RAG, and AI agents.',
        topics: [
          {
            name: 'LLM Prompting, Grounding & Agents',
            difficulty: 'Medium',
            summary: 'Structured outputs, Retrieval-Augmented Generation, and tool calling.',
            learningContent:
              'Modern AI systems pair foundation models with retrieval (RAG) and deterministic tools to reduce hallucination. Structured JSON schemas ensure downstream application reliability.',
          },
        ],
      },
      {
        name: 'Machine Learning',
        slug: 'machine-learning',
        description: 'Supervised/unsupervised learning, bias-variance tradeoff, evaluation metrics.',
        topics: [
          {
            name: 'Bias-Variance Tradeoff & Metrics',
            difficulty: 'Medium',
            summary: 'Overfitting, regularization, precision, recall, F1, and ROC-AUC.',
            learningContent:
              'High bias leads to underfitting; high variance causes overfitting to training noise. Use cross-validation, L1/L2 regularization, and precision/recall/F1 metrics—especially when classes are imbalanced where accuracy is misleading.',
          },
        ],
      },
      {
        name: 'SQL',
        slug: 'sql',
        description: 'Joins, aggregations, window functions, CTEs, and query optimization.',
        topics: [
          {
            name: 'Joins, Window Functions & Indexes',
            difficulty: 'Medium',
            summary: 'INNER/LEFT JOIN, ROW_NUMBER, RANK, and B-Tree index selectivity.',
            learningContent:
              'Window functions (ROW_NUMBER(), RANK(), LAG()) compute aggregates across partitions without collapsing rows. B-Tree indexes accelerate WHERE and JOIN predicates on high-cardinality columns, though excessive indexes slow down writes.',
          },
        ],
      },
      {
        name: 'DBMS',
        slug: 'dbms',
        description: 'Normalization, ACID transactions, isolation levels, locks, and indexing.',
        topics: [
          {
            name: 'ACID Properties & Normalization',
            difficulty: 'Easy',
            summary: 'Atomicity, Consistency, Isolation, Durability and 1NF through BCNF.',
            learningContent:
              'ACID guarantees reliable transactions even under concurrent access or power loss. Normalization removes update anomalies by decomposing relations up to 3NF/BCNF so every non-key attribute depends on the key, the whole key, and nothing but the key.',
          },
        ],
      },
      {
        name: 'Operating Systems',
        slug: 'operating-systems',
        description: 'Processes vs threads, CPU scheduling, deadlocks, and virtual memory.',
        topics: [
          {
            name: 'Deadlocks & Virtual Memory Paging',
            difficulty: 'Medium',
            summary: 'Coffman conditions, page tables, TLB, and thrashing.',
            learningContent:
              'Deadlock requires four Coffman conditions: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. Virtual memory isolates process address spaces using page tables and a Translation Lookaside Buffer (TLB) to cache virtual-to-physical mappings.',
          },
        ],
      },
      {
        name: 'DSA',
        slug: 'dsa',
        description: 'Arrays, hash maps, trees, graphs, dynamic programming, and complexity.',
        topics: [
          {
            name: 'Hash Maps, Sliding Window & Trees',
            difficulty: 'Medium',
            summary: 'Amortized O(1) lookups, two pointers, BFS/DFS traversals.',
            learningContent:
              'Choosing the right data structure turns O(n^2) brute force into O(n) or O(n log n). Hash maps support O(1) average lookup for complement/frequency problems; BFS finds shortest unweighted paths while DFS explores recursive tree structures.',
          },
        ],
      },
      {
        name: 'Cloud Computing',
        slug: 'cloud-computing',
        description: 'IaaS/PaaS/SaaS, containers, load balancing, IAM, and serverless architecture.',
        topics: [
          {
            name: 'Scalability, Load Balancing & IAM',
            difficulty: 'Medium',
            summary: 'Horizontal vs vertical scaling, least privilege, and stateless services.',
            learningContent:
              'Stateless application tiers scale horizontally behind Layer-7 load balancers while state lives in managed databases and caches. IAM follows least privilege using short-lived credentials rather than static root keys.',
          },
        ],
      },
      {
        name: 'Web Development',
        slug: 'web-development',
        description: 'React, TypeScript, REST APIs, CORS, WebSockets, and browser performance.',
        topics: [
          {
            name: 'REST APIs, CORS & Browser Security',
            difficulty: 'Medium',
            summary: 'HTTP semantics, preflight requests, CSRF, and state synchronization.',
            learningContent:
              'RESTful APIs use proper HTTP verbs and status codes (200, 201, 400, 401, 403, 404, 500). CORS policies enforce which origins may read responses via browser XHR/fetch, while WebSockets enable bidirectional low-latency messaging.',
          },
        ],
      },
      {
        name: 'DevOps',
        slug: 'devops',
        description: 'CI/CD pipelines, Docker containers, Kubernetes orchestration, and observability.',
        topics: [
          {
            name: 'Docker, CI/CD & Observability',
            difficulty: 'Medium',
            summary: 'Container layers, automated test gates, structured logging, and metrics.',
            learningContent:
              'Containers package immutable runtime dependencies using union filesystems and kernel namespaces. CI/CD pipelines automate linting, unit/integration tests, container builds, and zero-downtime rolling or blue-green deployments.',
          },
        ],
      },
    ];

    const categoryMap = new Map<string, { catId: number; firstTopicId: number }>();

    for (const s of subjects) {
      const [cat] = await db
        .insert(questionCategories)
        .values({ name: s.name, slug: s.slug, description: s.description })
        .returning();

      let firstTopicId = 0;
      for (const t of s.topics) {
        const [topic] = await db
          .insert(questionTopics)
          .values({
            categoryId: cat.id,
            name: t.name,
            difficulty: t.difficulty,
            summary: t.summary,
            learningContent: t.learningContent,
          })
          .returning();
        if (!firstTopicId) firstTopicId = topic.id;
      }
      categoryMap.set(s.slug, { catId: cat.id, firstTopicId });
    }

    const qSeed = [
      // Python
      {
        slug: 'python',
        domain: 'Python',
        topic: 'OOP & Memory',
        jobRole: 'Python Developer',
        difficulty: 'Easy',
        experienceLevel: 'Fresher',
        questionType: 'interview',
        questionText: 'What is the difference between a list and a tuple in Python, and when would you choose one over the other?',
        expectedAnswerPoints: [
          'Lists are mutable; tuples are immutable',
          'Tuples have slightly lower memory overhead and can be dictionary keys if elements are hashable',
          'Lists fit homogeneous dynamic collections; tuples fit fixed heterogeneous records',
        ],
        detailedExplanation:
          'Lists support in-place mutation (append, pop, sort), whereas tuples cannot be altered after creation. Because tuples are immutable and hashable (when containing hashable items), they are safe for dictionary keys, set elements, and fixed records like coordinates.',
        realWorldScenario: 'Returning multiple fixed configuration values from a helper function or using (user_id, date) as a composite cache key.',
        followUpQuestions: ['Can a tuple contain a mutable list inside it, and if so, is that tuple still hashable?'],
        commonMistakes: ['Saying tuples are always faster for iteration without mentioning mutability or hashability'],
      },
      {
        slug: 'python',
        domain: 'Python',
        topic: 'Exception Handling & Generators',
        jobRole: 'Python Developer',
        difficulty: 'Medium',
        experienceLevel: 'Fresher',
        questionType: 'mcq',
        questionText: 'Which keyword turns a Python function into a lazy iterator that yields values one at a time without loading the full sequence into memory?',
        options: ['return', 'yield', 'async', 'lambda'],
        correctOption: 'yield',
        expectedAnswerPoints: ['yield suspends function state and returns a generator iterator'],
        detailedExplanation: 'Using yield creates a generator function that produces items lazily on demand, keeping memory usage O(1) when streaming large files or logs.',
        realWorldScenario: 'Reading a 10 GB server log file line-by-line in a Python script.',
        followUpQuestions: ['How does yield differ from returning a list comprehension?'],
        commonMistakes: ['Confusing return with yield'],
      },
      // Linux
      {
        slug: 'linux',
        domain: 'Linux',
        topic: 'Permissions & Processes',
        jobRole: 'Linux Administrator',
        difficulty: 'Easy',
        experienceLevel: 'Fresher',
        questionType: 'interview',
        questionText: 'Explain what chmod 750 script.sh means and why you should avoid chmod 777 in production.',
        expectedAnswerPoints: [
          '7 (rwx) for owner, 5 (r-x) for group, 0 (---) for others',
          '777 grants read, write, and execute to every user on the system',
          'Violates principle of least privilege and allows tampering',
        ],
        detailedExplanation:
          'Each octal digit sums read (4), write (2), and execute (1). 750 gives full permissions to the owner, read+execute to the group, and no access to everyone else. 777 lets any local process or compromised service overwrite executable code.',
        realWorldScenario: 'Securing deployment scripts and private SSH keys on a shared Linux build server.',
        followUpQuestions: ['How do you inspect the current permissions and ownership of a file?'],
        commonMistakes: ['Mixing up the order of owner, group, and others'],
      },
      {
        slug: 'linux',
        domain: 'Linux',
        topic: 'Networking Commands',
        jobRole: 'Linux Administrator',
        difficulty: 'Medium',
        experienceLevel: 'Intermediate',
        questionType: 'mcq',
        questionText: 'Which modern Linux command displays active listening TCP/UDP sockets along with their associated process IDs?',
        options: ['ss -tulnp', 'df -h', 'uname -a', 'chmod +x'],
        correctOption: 'ss -tulnp',
        expectedAnswerPoints: ['ss -tulnp lists TCP, UDP, listening sockets, numeric ports, and processes'],
        detailedExplanation: 'ss (socket statistics) is the modern replacement for netstat. Flags -tulnp show TCP, UDP, listening sockets, numeric ports, and owning processes.',
        realWorldScenario: 'Checking which service is occupying port 3000 or 8080 on a Linux host.',
        followUpQuestions: ['What does the -n flag prevent ss from doing?'],
        commonMistakes: ['Using df -h which checks disk space instead of sockets'],
      },
      // Networking
      {
        slug: 'computer-networks',
        domain: 'Computer Networks',
        topic: 'TCP vs UDP',
        jobRole: 'Network Engineer',
        difficulty: 'Easy',
        experienceLevel: 'Fresher',
        questionType: 'interview',
        questionText: 'Compare TCP and UDP. Why do video calls typically prefer UDP while web page downloads use TCP?',
        expectedAnswerPoints: [
          'TCP provides connection setup, ACKs, ordering, and retransmission',
          'UDP is connectionless with minimal header overhead and no head-of-line blocking',
          'Live video prefers dropping stale packets over stalling to retransmit them',
        ],
        detailedExplanation:
          'TCP guarantees every byte arrives in exact order, which is critical for files and HTTP/TLS pages. In real-time audio/video, waiting for lost packet retransmissions introduces noticeable jitter and lag, so RTP over UDP is preferred.',
        realWorldScenario: 'Debugging choppy WebRTC voice calls on a corporate firewall blocking UDP.',
        followUpQuestions: ['Walk through the three steps of a TCP handshake.'],
        commonMistakes: ['Saying UDP is always insecure or never reliable at the application layer'],
      },
      {
        slug: 'computer-networks',
        domain: 'Computer Networks',
        topic: 'OSI Model & DNS',
        jobRole: 'Network Engineer',
        difficulty: 'Medium',
        experienceLevel: 'Fresher',
        questionType: 'mcq',
        questionText: 'At which layer of the OSI model do IP routing and logical IP addressing operate?',
        options: ['Layer 2 (Data Link)', 'Layer 3 (Network)', 'Layer 4 (Transport)', 'Layer 7 (Application)'],
        correctOption: 'Layer 3 (Network)',
        expectedAnswerPoints: ['Layer 3 handles IP addressing, packet forwarding, and routing'],
        detailedExplanation: 'Routers operate at Layer 3 (Network) using IP addresses, whereas switches forward frames at Layer 2 using MAC addresses.',
        realWorldScenario: 'Tracing packet hops across subnets using traceroute.',
        followUpQuestions: ['What protocol resolves an IPv4 address to a MAC address on a local LAN?'],
        commonMistakes: ['Confusing Layer 2 MAC switching with Layer 3 IP routing'],
      },
      // Cybersecurity
      {
        slug: 'cybersecurity',
        domain: 'Cybersecurity',
        topic: 'CIA Triad & Cryptography',
        jobRole: 'Cybersecurity Analyst',
        difficulty: 'Easy',
        experienceLevel: 'Fresher',
        questionType: 'interview',
        questionText: 'Explain the difference between encryption and hashing, and why passwords should be hashed with a salt rather than encrypted.',
        expectedAnswerPoints: [
          'Encryption is reversible with a key; hashing is one-way',
          'Passwords do not need to be decrypted by the server to verify login',
          'A unique per-user salt defeats rainbow tables and identical-hash detection',
        ],
        detailedExplanation:
          'Symmetric/asymmetric encryption protects data that must later be read back. Passwords only need verification, so one-way slow salted password hashes (Argon2, bcrypt, scrypt) ensure even a leaked database does not immediately expose plaintext credentials.',
        realWorldScenario: 'Auditing an authentication service during a security review.',
        followUpQuestions: ['Why is bcrypt or Argon2 preferred over plain SHA-256 for passwords?'],
        commonMistakes: ['Saying hashing is a form of encryption'],
      },
      {
        slug: 'cybersecurity',
        domain: 'Cybersecurity',
        topic: 'SOC & Incident Response',
        jobRole: 'SOC Analyst',
        difficulty: 'Medium',
        experienceLevel: 'Fresher',
        questionType: 'scenario',
        questionText: 'Your SIEM raises an alert: a developer workstation made 400 failed SSH login attempts to an internal production server followed by one successful login at 2:30 AM. What steps do you take?',
        expectedAnswerPoints: [
          'Verify whether it is a false positive or authorized maintenance window',
          'Inspect source IP, user account, and post-login commands/process logs',
          'Contain by isolating host or revoking compromised credentials/sessions',
          'Preserve logs for forensics and document lessons learned',
        ],
        detailedExplanation:
          'In SOC triage, correlate SIEM logs with identity provider and endpoint telemetry before jumping to conclusions. If unauthorized, isolate the compromised host, disable/rotate the account credentials, check lateral movement, and follow the NIST Incident Response lifecycle.',
        realWorldScenario: 'Tier-1/Tier-2 SOC alert triage on midnight brute-force activity.',
        followUpQuestions: ['What is the difference between an IDS and an IPS?'],
        commonMistakes: ['Immediately rebooting the machine and destroying volatile memory evidence'],
      },
      {
        slug: 'cybersecurity',
        domain: 'Cybersecurity',
        topic: 'OWASP Top 10 & CVSS',
        jobRole: 'Cybersecurity Analyst',
        difficulty: 'Medium',
        experienceLevel: 'Fresher',
        questionType: 'mcq',
        questionText: 'Which defense is the primary, most effective mitigation against SQL Injection vulnerabilities?',
        options: [
          'Client-side JavaScript validation',
          'Parameterized queries / prepared statements',
          'Hiding database error messages only',
          'Base64-encoding user inputs',
        ],
        correctOption: 'Parameterized queries / prepared statements',
        expectedAnswerPoints: ['Prepared statements separate SQL code structure from untrusted data values'],
        detailedExplanation: 'Parameterized queries bind user input strictly as data literals so the SQL parser never interprets input characters as executable SQL commands.',
        realWorldScenario: 'Reviewing a login or search endpoint that queries PostgreSQL.',
        followUpQuestions: ['Why is blocklisting keywords like SELECT or OR insufficient?'],
        commonMistakes: ['Relying on client-side validation or naive string stripping'],
      },
      // Web & Full Stack & Cloud & AI/ML & SQL & DSA & HR
      {
        slug: 'web-development',
        domain: 'Web Development',
        topic: 'REST & Auth',
        jobRole: 'Full Stack Developer',
        difficulty: 'Medium',
        experienceLevel: 'Fresher',
        questionType: 'interview',
        questionText: 'How does authentication differ from authorization, and how should a backend API enforce both?',
        expectedAnswerPoints: [
          'Authentication verifies who the user is (identity); authorization verifies what they are permitted to do',
          'Server verifies signed tokens/sessions on every protected request',
          'Ownership and role checks prevent IDOR / Broken Access Control',
        ],
        detailedExplanation:
          'Authentication answers "Who are you?" while authorization answers "Are you allowed to access or modify this resource?". Even when a user holds a valid JWT, the backend must verify resource ownership (userId === resource.ownerId) or admin role before executing mutations.',
        realWorldScenario: 'Preventing a logged-in student from viewing another student’s private interview report by changing an ID in the URL.',
        followUpQuestions: ['What HTTP status code represents unauthenticated (401) vs unauthorized (403)?'],
        commonMistakes: ['Performing authorization checks only in React UI routes'],
      },
      {
        slug: 'sql',
        domain: 'SQL',
        topic: 'Joins & Indexing',
        jobRole: 'Data Analyst',
        difficulty: 'Medium',
        experienceLevel: 'Fresher',
        questionType: 'interview',
        questionText: 'Explain the difference between INNER JOIN and LEFT JOIN, and how an index speeds up SQL queries at the cost of write overhead.',
        expectedAnswerPoints: [
          'INNER JOIN returns only matching rows from both tables',
          'LEFT JOIN keeps all rows from the left table and fills NULLs for unmatched right rows',
          'Indexes speed up reads via B-Tree lookups but require extra updates on INSERT/UPDATE/DELETE',
        ],
        detailedExplanation:
          'Understanding join semantics prevents silent data loss in reporting queries. Indexes maintain sorted data structures alongside the table so lookups avoid full sequential scans, at the cost of storage and write maintenance.',
        realWorldScenario: 'Listing all students along with their mock interview count, including students with zero interviews.',
        followUpQuestions: ['What is the difference between WHERE and HAVING in SQL?'],
        commonMistakes: ['Filtering right-table columns in WHERE after a LEFT JOIN, turning it into an INNER JOIN'],
      },
      {
        slug: 'dsa',
        domain: 'DSA',
        topic: 'Complexity & Hash Maps',
        jobRole: 'Software Developer',
        difficulty: 'Medium',
        experienceLevel: 'Fresher',
        questionType: 'interview',
        questionText: 'How do hash tables achieve O(1) average lookup time, and what happens in the worst case during hash collisions?',
        expectedAnswerPoints: [
          'Hash function maps keys to bucket indices',
          'Collisions handled via chaining or open addressing',
          'Worst-case degrades to O(n) if many keys collide into the same bucket; load-factor resizing keeps it bounded',
        ],
        detailedExplanation:
          'A good hash function distributes keys uniformly across buckets. When collisions occur, chaining traverses a bucket list/tree. Keeping load factor below ~0.75 via resizing preserves amortized O(1) performance.',
        realWorldScenario: 'Deduplicating millions of incoming telemetry events in real time.',
        followUpQuestions: ['When would you prefer a balanced BST (O(log n)) over a hash table?'],
        commonMistakes: ['Assuming hash lookups are always guaranteed O(1) without considering collisions'],
      },
      {
        slug: 'cloud-computing',
        domain: 'Cloud Computing',
        topic: 'Scalability & Containers',
        jobRole: 'Cloud Engineer',
        difficulty: 'Medium',
        experienceLevel: 'Fresher',
        questionType: 'interview',
        questionText: 'What is the difference between horizontal scaling and vertical scaling, and why should web servers remain stateless for horizontal scaling?',
        expectedAnswerPoints: [
          'Vertical scaling adds CPU/RAM to one node; horizontal scaling adds more instances behind a load balancer',
          'Stateless servers store session/app state externally in DB or Redis',
          'Any instance can handle any request seamlessly during autoscaling or crashes',
        ],
        detailedExplanation:
          'Vertical scaling hits hardware limits and creates single points of failure. Horizontal scaling lets load balancers distribute traffic across elastic instances, provided local memory does not hold sticky user state.',
        realWorldScenario: 'Handling a 10x spike in campus placement exam traffic.',
        followUpQuestions: ['What role does a health check play in a load balancer?'],
        commonMistakes: ['Storing uploaded files or user sessions only on local container disk'],
      },
      {
        slug: 'artificial-intelligence',
        domain: 'Artificial Intelligence',
        topic: 'LLMs & RAG',
        jobRole: 'AI/ML Engineer',
        difficulty: 'Medium',
        experienceLevel: 'Fresher',
        questionType: 'interview',
        questionText: 'What problem does Retrieval-Augmented Generation (RAG) solve compared to relying solely on an LLM’s pre-trained weights?',
        expectedAnswerPoints: [
          'Grounds responses in up-to-date, private, or domain-specific documents',
          'Reduces factual hallucinations and provides source attribution',
          'Avoids expensive model retraining whenever knowledge changes',
        ],
        detailedExplanation:
          'RAG retrieves relevant chunks via vector or hybrid search at query time and injects them into the model context window, allowing verifiable, current answers without fine-tuning weights for every document update.',
        realWorldScenario: 'Building an internal enterprise policy or technical documentation assistant.',
        followUpQuestions: ['How do chunk size and embedding quality affect RAG accuracy?'],
        commonMistakes: ['Confusing fine-tuning style/behavior with injecting new factual knowledge'],
      },
      {
        slug: 'web-development',
        domain: 'Web Development',
        topic: 'Behavioral & HR',
        jobRole: 'Software Developer',
        difficulty: 'Easy',
        experienceLevel: 'Fresher',
        questionType: 'interview',
        questionText: 'Tell me about a time you faced a difficult technical bug or tight deadline in a project. How did you handle it?',
        expectedAnswerPoints: [
          'Use the STAR framework: Situation, Task, Action, Result',
          'Highlight calm debugging, collaboration, and measurable outcome',
          'Mention what you learned to prevent recurrence',
        ],
        detailedExplanation:
          'HR interviewers assess ownership, communication clarity, and problem-solving maturity. Structuring your story with Situation, Task, Action, and Result keeps the answer concise and persuasive.',
        realWorldScenario: 'Standard HR and behavioral placement round.',
        followUpQuestions: ['If you did that project again, what would you change from day one?'],
        commonMistakes: ['Giving vague stories without explaining your own specific actions'],
      },
    ];

    for (const q of qSeed) {
      const mapping = categoryMap.get(q.slug);
      await db.insert(interviewQuestions).values({
        categoryId: mapping?.catId ?? null,
        topicId: mapping?.firstTopicId ?? null,
        domain: q.domain,
        topic: q.topic,
        jobRole: q.jobRole,
        difficulty: q.difficulty,
        experienceLevel: q.experienceLevel,
        questionType: q.questionType,
        questionText: q.questionText,
        options: q.options ?? null,
        correctOption: q.correctOption ?? null,
        expectedAnswerPoints: q.expectedAnswerPoints,
        detailedExplanation: q.detailedExplanation,
        realWorldScenario: q.realWorldScenario,
        followUpQuestions: q.followUpQuestions,
        commonMistakes: q.commonMistakes,
        verificationNotes: 'Verified core placement curriculum',
        reviewed: true,
      });
    }
  }

  // Seed coding questions if empty
  const existingCoding = await db.select({ count: sql<number>`count(*)::int` }).from(codingQuestions);
  if ((existingCoding[0]?.count ?? 0) === 0) {
    await db.insert(codingQuestions).values([
      {
        title: 'Two Sum Indices',
        slug: 'two-sum-indices',
        domain: 'DSA',
        difficulty: 'Easy',
        description:
          'Given an array of integers nums and an integer target, return the 0-based indices [i, j] of the two numbers such that they add up to target. You may assume exactly one valid pair exists and you cannot use the same element twice.',
        starterCode: `function solve(input) {\n  // input = { nums: number[], target: number }\n  const { nums, target } = input;\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const complement = target - nums[i];\n    if (seen.has(complement)) {\n      return [seen.get(complement), i];\n    }\n    seen.set(nums[i], i);\n  }\n  return [];\n}`,
        testCases: [
          { input: JSON.stringify({ nums: [2, 7, 11, 15], target: 9 }), expected: JSON.stringify([0, 1]) },
          { input: JSON.stringify({ nums: [3, 2, 4], target: 6 }), expected: JSON.stringify([1, 2]) },
          { input: JSON.stringify({ nums: [3, 3], target: 6 }), expected: JSON.stringify([0, 1]) },
        ],
        hints: [
          'Store each visited number and its index in a hash map.',
          'For every element x, check if (target - x) is already in the map.',
        ],
        expectedComplexity: 'Time: O(n), Space: O(n)',
        solutionExplanation:
          'A single pass hash map records values to indices in O(1) average time, avoiding an O(n^2) nested loop.',
      },
      {
        title: 'Valid Brackets Validator',
        slug: 'valid-brackets-validator',
        domain: 'DSA',
        difficulty: 'Easy',
        description:
          'Given a string s containing only the characters (), {}, and [], determine if the input string has properly nested and closed brackets. Return true or false.',
        starterCode: `function solve(s) {\n  // s is a string like "({[]})"\n  const stack = [];\n  const pairs = { ')': '(', '}': '{', ']': '[' };\n  for (const ch of s) {\n    if (ch === '(' || ch === '{' || ch === '[') {\n      stack.push(ch);\n    } else if (stack.pop() !== pairs[ch]) {\n      return false;\n    }\n  }\n  return stack.length === 0;\n}`,
        testCases: [
          { input: JSON.stringify('({[]})'), expected: JSON.stringify(true) },
          { input: JSON.stringify('([)]'), expected: JSON.stringify(false) },
          { input: JSON.stringify('()[]{}'), expected: JSON.stringify(true) },
          { input: JSON.stringify('('), expected: JSON.stringify(false) },
        ],
        hints: [
          'Use a stack to track expected opening brackets.',
          'Ensure the stack is empty at the end.',
        ],
        expectedComplexity: 'Time: O(n), Space: O(n)',
        solutionExplanation:
          'Pushing opening brackets onto a LIFO stack ensures the most recently opened bracket is matched first.',
      },
      {
        title: 'Merge Overlapping Intervals',
        slug: 'merge-overlapping-intervals',
        domain: 'DSA',
        difficulty: 'Medium',
        description:
          'Given an array of intervals where intervals[i] = [start, end], merge all overlapping intervals and return an array of non-overlapping intervals sorted by start time.',
        starterCode: `function solve(intervals) {\n  if (!intervals.length) return [];\n  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);\n  const merged = [sorted[0]];\n  for (let i = 1; i < sorted.length; i++) {\n    const last = merged[merged.length - 1];\n    if (sorted[i][0] <= last[1]) {\n      last[1] = Math.max(last[1], sorted[i][1]);\n    } else {\n      merged.push([...sorted[i]]);\n    }\n  }\n  return merged;\n}`,
        testCases: [
          { input: JSON.stringify([[1, 3], [2, 6], [8, 10], [15, 18]]), expected: JSON.stringify([[1, 6], [8, 10], [15, 18]]) },
          { input: JSON.stringify([[1, 4], [4, 5]]), expected: JSON.stringify([[1, 5]]) },
        ],
        hints: [
          'Sort intervals by their start coordinate first.',
          'Compare the current interval start with the previous merged interval end.',
        ],
        expectedComplexity: 'Time: O(n log n), Space: O(n)',
        solutionExplanation:
          'Sorting brings overlapping intervals adjacent to each other so a single linear pass can coalesce them.',
      },
      {
        title: 'Failed Login Brute-Force Detector',
        slug: 'failed-login-detector',
        domain: 'Cybersecurity',
        difficulty: 'Medium',
        description:
          'Given an array of authentication events [{ ip, success, timestamp }] sorted by timestamp (seconds) and threshold k, return a sorted array of unique IP addresses that had >= k failed attempts within any 60-second window.',
        starterCode: `function solve(input) {\n  const { events, k } = input;\n  const failures = new Map();\n  const flagged = new Set();\n  for (const ev of events) {\n    if (ev.success) continue;\n    if (!failures.has(ev.ip)) failures.set(ev.ip, []);\n    const q = failures.get(ev.ip);\n    q.push(ev.timestamp);\n    while (q.length && ev.timestamp - q[0] > 60) {\n      q.shift();\n    }\n    if (q.length >= k) flagged.add(ev.ip);\n  }\n  return Array.from(flagged).sort();\n}`,
        testCases: [
          {
            input: JSON.stringify({
              k: 3,
              events: [
                { ip: '10.0.0.5', success: false, timestamp: 10 },
                { ip: '10.0.0.5', success: false, timestamp: 25 },
                { ip: '10.0.0.8', success: false, timestamp: 30 },
                { ip: '10.0.0.5', success: false, timestamp: 50 },
              ],
            }),
            expected: JSON.stringify(['10.0.0.5']),
          },
          {
            input: JSON.stringify({
              k: 3,
              events: [
                { ip: '192.168.1.2', success: false, timestamp: 10 },
                { ip: '192.168.1.2', success: false, timestamp: 40 },
                { ip: '192.168.1.2', success: false, timestamp: 95 },
              ],
            }),
            expected: JSON.stringify([]),
          },
        ],
        hints: [
          'Maintain a sliding window queue of failed timestamps per IP address.',
          'Evict timestamps older than currentTimestamp - 60.',
        ],
        expectedComplexity: 'Time: O(n), Space: O(n)',
        solutionExplanation:
          'Sliding-window queues per IP detect burst attacks in linear time, mirroring real SIEM correlation rules.',
      },
    ]);
  }

  // Seed default AI agent prompt configs
  const existingPrompts = await db.select({ count: sql<number>`count(*)::int` }).from(aiPromptConfigs);
  if ((existingPrompts[0]?.count ?? 0) === 0) {
    await db.insert(aiPromptConfigs).values([
      {
        agentKey: 'english_tutor',
        agentName: 'English Tutor & Grammar Coach Agent',
        systemPrompt:
          'You are PrepMate AI’s friendly, patient English-speaking partner. Ask one question at a time, maintain conversation context, encourage fluency, and gently correct clear grammar or tense mistakes with simple explanations.',
      },
      {
        agentKey: 'technical_interviewer',
        agentName: 'Technical Interviewer Agent',
        systemPrompt:
          'You are a structured, fair senior technical interviewer. Evaluate conceptual accuracy, clarity, and completeness, ask realistic follow-up questions, and never fabricate technical facts.',
      },
      {
        agentKey: 'cybersecurity_interviewer',
        agentName: 'Cybersecurity Specialist Interviewer Agent',
        systemPrompt:
          'You are a principal cybersecurity architect interviewing candidates on CIA triad, OWASP Top 10, SOC triage, cryptography, and secure engineering practices.',
      },
      {
        agentKey: 'hr_interviewer',
        agentName: 'HR & Behavioral Interviewer Agent',
        systemPrompt:
          'You are a thoughtful HR interviewer evaluating communication clarity, STAR structure, ownership, teamwork, and cultural alignment.',
      },
    ]);
  }

  // Ensure today's daily challenge exists
  await ensureTodayDailyChallenge();
}

export async function ensureTodayDailyChallenge() {
  const today = new Date().toISOString().slice(0, 10);
  const existing = await db
    .select()
    .from(dailyChallenges)
    .where(eq(dailyChallenges.challengeDate, today))
    .limit(1);

  if (existing.length > 0) return existing[0];

  const codingRows = await db.select().from(codingQuestions).limit(1);
  const codingId = codingRows[0]?.id ?? null;

  const [created] = await db
    .insert(dailyChallenges)
    .values({
      challengeDate: today,
      englishPrompts: [
        'Introduce yourself in 3 clear sentences focusing on your degree and career goal.',
        'Describe a project you built recently using past tense verbs accurately.',
        'Explain one complex technical concept to a non-technical friend.',
        'Politely disagree with a teammate’s proposal during a meeting and offer an alternative.',
        'Summarize why a company should hire you for an entry-level engineering role.',
      ],
      technicalMcqs: [
        {
          question: 'Which HTTP status code indicates the user is authenticated but lacks permission to perform the action?',
          options: ['400 Bad Request', '401 Unauthorized', '403 Forbidden', '404 Not Found'],
          answer: '403 Forbidden',
          explanation: '401 means unauthenticated/missing credentials, whereas 403 means authenticated identity lacks authorization.',
        },
        {
          question: 'What is the worst-case time complexity of searching an element in a balanced Binary Search Tree (BST)?',
          options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
          answer: 'O(log n)',
          explanation: 'Height-balanced BSTs (like AVL or Red-Black trees) guarantee O(log n) height.',
        },
        {
          question: 'In PostgreSQL, which constraint guarantees every value in a column exists in a referenced parent table?',
          options: ['UNIQUE', 'CHECK', 'FOREIGN KEY', 'NOT NULL'],
          answer: 'FOREIGN KEY',
          explanation: 'Foreign keys enforce referential integrity between child and parent tables.',
        },
        {
          question: 'Which Linux command searches recursively for a text pattern inside files?',
          options: ['grep -rn', 'chmod -R', 'ls -la', 'tar -xzf'],
          answer: 'grep -rn',
          explanation: 'grep -rn recursively searches directories (-r) and prints matching line numbers (-n).',
        },
        {
          question: 'Why are salts added before hashing user passwords?',
          options: [
            'To compress the password length',
            'To prevent precomputed rainbow table attacks and identical hashes',
            'To make the hash reversible for password recovery',
            'To speed up SQL indexing',
          ],
          answer: 'To prevent precomputed rainbow table attacks and identical hashes',
          explanation: 'A unique random salt ensures two users with the same password produce completely different hashes.',
        },
      ],
      codingQuestionId: codingId,
      hrPrompt: 'Tell me about a time you received critical feedback on your code or presentation. How did you respond?',
      vocabularyWord: {
        word: 'Articulate',
        meaning: 'Having or showing the ability to speak fluently, clearly, and coherently.',
        example: 'She gave an articulate explanation of how her API rate limiter prevented downtime.',
      },
      communicationPrompt:
        'Record or write a 45-second status update explaining a blocker you encountered and your proposed next step.',
    })
    .returning();

  return created;
}
