const bcrypt = require('bcryptjs');
const { pool, withTransaction, testConnection } = require('../config/database');
function futureDateISO(daysFromNow) {
  const d = new Date(Date.now() + daysFromNow * 86400000);
  return d.toISOString().split('T')[0];
}
function hoursAgo(h) {
  return new Date(Date.now() - h * 3600000).toISOString();
}
function daysAgo(d) {
  return new Date(Date.now() - d * 86400000).toISOString();
}
async function seedDatabase() {
  const connected = await testConnection();
  if (!connected) {
    throw new Error('Could not connect to PostgreSQL.');
  }
  const demoOrgId = 'org_acme';
  const passwordHash = await bcrypt.hash('password123', 10);
  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO organizations (id, name, created_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO NOTHING`,
      [demoOrgId, 'Acme Digital', daysAgo(30)]
    );
    const users = [
      ['usr_admin_1', demoOrgId, 'Sarah Jenkins', 'admin@acmedigital.com', passwordHash, 'admin', 'Organization Admin', 'avatar-indigo'],
      ['usr_mem_1', demoOrgId, 'Alex Rivera', 'alex@acmedigital.com', passwordHash, 'member', 'Lead Product Designer', 'avatar-emerald'],
      ['usr_mem_2', demoOrgId, 'Priya Nair', 'priya@acmedigital.com', passwordHash, 'member', 'Frontend Engineer', 'avatar-sky'],
      ['usr_mem_3', demoOrgId, 'David Chen', 'david@acmedigital.com', passwordHash, 'member', 'Backend Engineer', 'avatar-amber'],
      ['usr_mem_4', demoOrgId, 'Maya Patel', 'maya@acmedigital.com', passwordHash, 'member', 'QA Analyst', 'avatar-rose'],
    ];
    for (const u of users) {
      await client.query(
        `INSERT INTO users (id, org_id, name, email, password_hash, role, job_title, avatar_color)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        u
      );
    }
    const teams = [
      ['tm_product', demoOrgId, 'Product Design', 'Owns user research, design systems, and high-fidelity UI prototypes.', 'indigo', daysAgo(24)],
      ['tm_engineering', demoOrgId, 'Core Engineering', 'Builds platform APIs, frontend architecture, and automated testing pipelines.', 'emerald', daysAgo(20)],
    ];

    for (const t of teams) {
      await client.query(
        `INSERT INTO teams (id, org_id, name, description, color, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO NOTHING`,
        t
      );
    }
    const teamMembers = [
      ['tmm_1', 'tm_product', 'usr_mem_1', 'Design Lead'],
      ['tmm_2', 'tm_product', 'usr_mem_2', 'UI Collaborator'],
      ['tmm_3', 'tm_engineering', 'usr_mem_2', 'Frontend Lead'],
      ['tmm_4', 'tm_engineering', 'usr_mem_3', 'API Engineer'],
      ['tmm_5', 'tm_engineering', 'usr_mem_4', 'QA Specialist'],
    ];
    for (const tm of teamMembers) {
      await client.query(
        `INSERT INTO team_members (id, team_id, user_id, team_role)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (team_id, user_id) DO NOTHING`,
        tm
      );
    }

     const tasks = [
      [
        'tsk_1',
        demoOrgId,
        'tm_product',
        'Audit mobile navigation accessibility',
        'Review color contrast ratios, keyboard focus states, and touch target sizing across mobile views.\n\nWhat to do:\n1. Test bottom bar & drawer targets at 375px viewport width.\n2. Verify WCAG AA contrast on muted labels in light & dark modes.\n3. Log any gaps before engineering handoff.',
        'usr_mem_1',
        'usr_admin_1',
        'high',
        'in_progress',
        futureDateISO(2),
        daysAgo(4),
        hoursAgo(5),
      ],
      [
        'tsk_2',
        demoOrgId,
        'tm_product',
        'Create Q1 executive slide deck',
        'Compile KPI highlights, user adoption trends, and upcoming roadmap milestones for stakeholders.\n\nDeliverables:\n- 10–12 clean slides with chart exports\n- Executive summary slide covering Q1 wins & Q2 focus',
        'usr_mem_1',
        'usr_admin_1',
        'urgent',
        'todo',
        futureDateISO(1),
        daysAgo(1),
        hoursAgo(2),
      ],
       [
        'tsk_3',
        demoOrgId,
        'tm_engineering',
        'Optimize dashboard chart rendering',
        'Reduce layout thrashing during window resize events and verify dark mode contrast.',
        'usr_mem_2',
        'usr_admin_1',
        'medium',
        'in_review',
        futureDateISO(4),
        daysAgo(5),
        hoursAgo(12),
      ],
      [
        'tsk_4',
        demoOrgId,
        'tm_engineering',
        'Deploy webhook retry service',
        'Add exponential backoff for failed notification deliveries with structured audit logging.',
        'usr_mem_3',
        'usr_admin_1',
        'high',
        'completed',
        futureDateISO(-1),
        daysAgo(8),
        daysAgo(1),
      ],
       [
        'tsk_5',
        demoOrgId,
        'tm_engineering',
        'Run regression tests on RBAC rules',
        'Ensure standard members cannot trigger team creation, deletion, or member removal endpoints.',
        'usr_mem_4',
        'usr_admin_1',
        'urgent',
        'in_progress',
        futureDateISO(0),
        daysAgo(2),
        hoursAgo(3),
      ],
      [
        'tsk_6',
        demoOrgId,
        'tm_product',
        'Document design token library',
        'Publish spacing, border radius, and typography scale references for engineering handoff.',
        'usr_mem_1',
        'usr_admin_1',
        'low',
        'completed',
        futureDateISO(-3),
        daysAgo(12),
        daysAgo(3),
      ],
    ];
    for (const task of tasks) {
      await client.query(
        `INSERT INTO tasks (id, org_id, team_id, title, description, assignee_id, assigned_by_id, priority, status, due_date, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (id) DO NOTHING`,
        task
      );
    }
    const links = [
      ['lnk_seed_1', 'tsk_1', 'WCAG 2.2 Contrast Guidelines', 'https://www.w3.org/WAI/WCAG22/quickref/'],
      ['lnk_seed_2', 'tsk_1', 'Mobile Navigation Checklist', 'https://web.dev/explore/accessible'],
      ['lnk_seed_3', 'tsk_2', 'Brand Presentation Guidelines', 'https://www.figma.com/'],
    ];
    for (const l of links) {
      await client.query(
        `INSERT INTO task_links (id, task_id, label, url)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO NOTHING`,
        l
      );
    }

    const files = [
      [
        'img_seed_1',
        'tsk_1',
        demoOrgId,
        'usr_admin_1',
        'mobile-nav-audit.png',
        null,
        'image/png',
        0,
        'https://placehold.co/800x480/eef2ff/4338ca?text=Mobile+Nav+Audit+Reference',
        'Current mobile drawer wireframe reference',
        'external',
      ],
      [
        'img_seed_2',
        'tsk_2',
        demoOrgId,
        'usr_admin_1',
        'q1-slide-template.png',
        null,
        'image/png',
        0,
        'https://placehold.co/800x480/ecfdf5/047857?text=Q1+Slide+Template+Preview',
        'Approved executive KPI slide layout',
        'external',
      ],
    ];

     for (const f of files) {
      await client.query(
        `INSERT INTO task_files (id, task_id, org_id, uploaded_by_id, original_name, stored_name, mime_type, size_bytes, url, caption, source_type)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (id) DO NOTHING`,
        f
      );
    }
    await client.query(
      `INSERT INTO invitations (id, token, org_id, team_id, email, team_role, invited_by_id, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8)
       ON CONFLICT (id) DO NOTHING`,
      ['inv_demo_1', 'acme-elena-ux9k2', demoOrgId, 'tm_product', 'elena@acmedigital.com', 'UX Researcher', 'usr_admin_1', hoursAgo(4)]
    );
    const notifications = [
      ['ntf_1', 'usr_mem_1', demoOrgId, 'New Task Assigned', 'Sarah Jenkins assigned you "Create Q1 executive slide deck" (Urgent priority).', 'task_assigned', 'tsk_2', false, hoursAgo(2)],
      ['ntf_2', 'usr_mem_1', demoOrgId, 'New Task Assigned', 'Sarah Jenkins assigned you "Audit mobile navigation accessibility" (High priority).', 'task_assigned', 'tsk_1', false, daysAgo(2)],
      ['ntf_3', 'usr_mem_4', demoOrgId, 'New Task Assigned', 'Sarah Jenkins assigned you "Run regression tests on RBAC rules".', 'task_assigned', 'tsk_5', false, daysAgo(1)],
      ['ntf_4', 'usr_admin_1', demoOrgId, 'Task Completed', 'David Chen marked "Deploy webhook retry service" as Completed.', 'status_changed', 'tsk_4', false, daysAgo(1)],
    ];

    for (const n of notifications) {
      await client.query(
        `INSERT INTO notifications (id, user_id, org_id, title, message, type, task_id, is_read, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO NOTHING`,
        n
      );
    }
    const activities = [
      ['act_1', demoOrgId, 'usr_admin_1', 'Sarah Jenkins sent an invite link to elena@acmedigital.com (UX Researcher)', hoursAgo(4)],
      ['act_2', demoOrgId, 'usr_admin_1', 'Sarah Jenkins assigned "Create Q1 executive slide deck" to Alex Rivera', hoursAgo(2)],
      ['act_3', demoOrgId, 'usr_mem_3', 'David Chen marked "Deploy webhook retry service" as Completed', daysAgo(1)],
      ['act_4', demoOrgId, 'usr_admin_1', 'Sarah Jenkins created team Core Engineering with 3 members', daysAgo(20)],
    ];
    for (const a of activities) {
      await client.query(
        `INSERT INTO activity_logs (id, org_id, actor_id, text, created_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO NOTHING`,
        a
      );
    }
  });
  console.log('Seed data ready (Acme Digital demo workspace).');
  console.log('Demo credentials (password: password123):');
  console.log('  Admin:  admin@acmedigital.com');
  console.log('  Member: alex@acmedigital.com');
  console.log('  Member: priya@acmedigital.com');
  console.log('  Invite: /invite/acme-elena-ux9k2 (elena@acmedigital.com)');
}
if (require.main === module) {
  seedDatabase()
    .then(() => pool.end())
    .catch((err) => {
      console.error('Database seed failed:', err.message);
      process.exit(1);
    });
}

module.exports = { seedDatabase };