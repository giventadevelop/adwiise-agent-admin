import type { AdminHelpRouteInfo } from '../types';

/** Longest-prefix wins when resolving pathname → feature. */
const ROUTE_ENTRIES: Array<{ prefix: string; info: AdminHelpRouteInfo }> = [
  {
    prefix: '/admin/manage-usage',
    info: {
      featureKey: 'manage-usage',
      label: 'Manage Users',
      summary: 'Edit people, roles, and approval for the selected organization.',
      commonTasks: [
        'Search for a member by email',
        'Change role to ADMIN after they registered on the satellite',
        'Approve a pending member',
      ],
      relatedRoutes: ['/admin/manage-usage', '/admin/user-profile-access-roles'],
      suggestedChips: [
        'How do I promote someone to ADMIN?',
        'Why must they register on the satellite first?',
        'What roles can I assign?',
      ],
    },
  },
  {
    prefix: '/admin/user-profile-access-roles',
    info: {
      featureKey: 'profile-role-mappings',
      label: 'Profile Role Mappings',
      summary: 'List user_profile_access_role rows with profile and Clerk fields. Super Admin only.',
      commonTasks: [
        'Filter by tenant or role code',
        'Find mappings with null Clerk environment',
        'Open Manage Users edit from a mapping row',
      ],
      relatedRoutes: ['/admin/user-profile-access-roles', '/admin/manage-usage'],
      suggestedChips: [
        'What is user_profile_access_role?',
        'How do I see all ADMIN mappings?',
        'Where do I change a user role?',
      ],
    },
  },
  {
    prefix: '/admin/manage-events',
    info: {
      featureKey: 'manage-events',
      label: 'Manage Events',
      summary: 'Create, edit, and publish events for the public site.',
      commonTasks: ['Create an event', 'Set tickets and dates', 'Make the event visible'],
      relatedRoutes: ['/admin/manage-events', '/admin/media', '/admin/events/registrations'],
      suggestedChips: [
        'How do I create a new event?',
        'How do I upload images for an event?',
        'Why is my event not on the public page?',
      ],
    },
  },
  {
    prefix: '/admin/events/new',
    info: {
      featureKey: 'manage-events',
      label: 'New Event',
      summary: 'Form to create a new event.',
      commonTasks: ['Fill title and dates', 'Configure tickets', 'Save and publish'],
      relatedRoutes: ['/admin/manage-events', '/admin/media'],
      suggestedChips: ['What fields are required for an event?', 'How do I attach media later?'],
    },
  },
  {
    prefix: '/admin/events/dashboard',
    info: {
      featureKey: 'event-analytics',
      label: 'Event Analytics',
      summary: 'Attendance and ticket activity across events.',
      commonTasks: ['Compare event performance', 'Review attendance'],
      relatedRoutes: ['/admin/events/dashboard', '/admin/sales-analytics'],
      suggestedChips: ['What does Event Analytics show?', 'Where do I see ticket sales?'],
    },
  },
  {
    prefix: '/admin/events/registrations',
    info: {
      featureKey: 'event-registrations',
      label: 'Registrations',
      summary: 'Attendee and guest signup lists.',
      commonTasks: ['Find who signed up', 'Open an attendee list'],
      relatedRoutes: ['/admin/events/registrations', '/admin/qr-scanner'],
      suggestedChips: ['Where is the attendee list?', 'How is this different from sales analytics?'],
    },
  },
  {
    prefix: '/admin/events',
    info: {
      featureKey: 'manage-events',
      label: 'Events',
      summary:
        'Event admin screens including Tickets Sold (all ticket transactions, QR email, refunds). Offline request ops live on Manual Payments.',
      commonTasks: [
        'Edit an event',
        'Manage tickets and QR email',
        'Manage event media',
        'Choose Bulk QR email branding template',
      ],
      relatedRoutes: ['/admin/manage-events', '/admin/media', '/admin/manual-payments'],
      suggestedChips: [
        'How do I edit an event?',
        'How do I add event media?',
        'How do I choose a branding template for Bulk QR email?',
      ],
    },
  },
  {
    prefix: '/admin/media',
    info: {
      featureKey: 'media-management',
      label: 'Media Management',
      summary: 'Upload images and files used by events and pages.',
      commonTasks: ['Upload an image', 'Find a file for an event'],
      relatedRoutes: ['/admin/media', '/admin/gallery/albums', '/admin/gallery/categories'],
      suggestedChips: [
        'How do I upload media for an event?',
        'What is the difference between Media and Gallery Albums?',
      ],
    },
  },
  {
    prefix: '/admin/gallery/albums',
    info: {
      featureKey: 'gallery-albums',
      label: 'Gallery Albums',
      summary:
        'Public photo albums on the gallery page. Covers, temporary cover recovery, and category assignment.',
      commonTasks: [
        'Create an album',
        'Add photos to an album',
        'Set or fix the album cover',
        'Assign a gallery category',
      ],
      relatedRoutes: [
        '/admin/gallery/albums',
        '/admin/gallery/categories',
        '/admin/media',
      ],
      suggestedChips: [
        'How do I create a public photo album?',
        'Why is the album cover blank?',
        'How do I assign a gallery category?',
      ],
    },
  },
  {
    prefix: '/admin/gallery/categories',
    info: {
      featureKey: 'gallery-categories',
      label: 'Gallery Categories',
      summary:
        'Tenant-scoped category labels for gallery albums (not Official Document Categories).',
      commonTasks: [
        'Add a gallery category',
        'Edit or deactivate a category',
        'Open albums to assign a category',
      ],
      relatedRoutes: ['/admin/gallery/categories', '/admin/gallery/albums'],
      suggestedChips: [
        'How do I create a gallery category?',
        'Why does Category only show Uncategorized?',
      ],
    },
  },
  {
    prefix: '/admin/membership/plans',
    info: {
      featureKey: 'membership-plans',
      label: 'Membership Plans',
      summary: 'Define membership products people can buy.',
      commonTasks: ['Create a plan', 'Set price and benefits'],
      relatedRoutes: ['/admin/membership/plans', '/admin/membership/subscriptions'],
      suggestedChips: ['How do I create a membership plan?', 'Where do I see who subscribed?'],
    },
  },
  {
    prefix: '/admin/membership/subscriptions',
    info: {
      featureKey: 'membership-subscriptions',
      label: 'Membership Subscriptions',
      summary: 'Who has active, pending, or canceled memberships.',
      commonTasks: ['Find a subscriber', 'Check subscription status'],
      relatedRoutes: ['/admin/membership/subscriptions', '/admin/membership/plans'],
      suggestedChips: ['How do I find who has an active membership?'],
    },
  },
  {
    prefix: '/admin/membership',
    info: {
      featureKey: 'membership-plans',
      label: 'Membership',
      summary: 'Membership plans and subscriptions.',
      commonTasks: ['Manage plans', 'Review subscriptions'],
      relatedRoutes: ['/admin/membership/plans', '/admin/membership/subscriptions'],
      suggestedChips: ['Difference between plans and subscriptions?'],
    },
  },
  {
    prefix: '/admin/bulk-email',
    info: {
      featureKey: 'bulk-email',
      label: 'Bulk Email',
      summary: 'Send one announcement to many people.',
      commonTasks: ['Compose a campaign', 'Choose recipients'],
      relatedRoutes: ['/admin/bulk-email', '/admin/tenant-email-addresses'],
      suggestedChips: ['How do I send a bulk email?', 'Where do I set the sender address?'],
    },
  },
  {
    prefix: '/admin/tenant-email-addresses',
    info: {
      featureKey: 'tenant-email-addresses',
      label: 'Email Addresses',
      summary: 'Official sender and contact emails for the organization.',
      commonTasks: ['Add a sender address'],
      relatedRoutes: ['/admin/tenant-email-addresses', '/admin/bulk-email'],
      suggestedChips: ['How do I add an organization email address?'],
    },
  },
  {
    prefix: '/admin/qr-scanner',
    info: {
      featureKey: 'qr-scanner',
      label: 'QR Scanner',
      summary: 'Scan ticket QR codes at the door.',
      commonTasks: ['Check in a guest'],
      relatedRoutes: ['/admin/qr-scanner', '/admin/check-in-analytics'],
      suggestedChips: ['How do I check in a ticket at the door?'],
    },
  },
  {
    prefix: '/admin/check-in-analytics',
    info: {
      featureKey: 'check-in-analytics',
      label: 'Check-in Analytics',
      summary: 'Arrivals compared with ticket buyers.',
      commonTasks: ['Review door stats'],
      relatedRoutes: ['/admin/check-in-analytics', '/admin/qr-scanner'],
      suggestedChips: ['What does check-in analytics show?'],
    },
  },
  {
    prefix: '/admin/sales-analytics',
    info: {
      featureKey: 'sales-analytics',
      label: 'Sales Analytics',
      summary: 'Ticket revenue and sales totals.',
      commonTasks: ['Review ticket revenue'],
      relatedRoutes: ['/admin/sales-analytics'],
      suggestedChips: ['Where do I see ticket revenue?'],
    },
  },
  {
    prefix: '/admin/retail',
    info: {
      featureKey: 'retail',
      label: 'Retail',
      summary: 'Morning brief, uploads, locations, and integrations for retail shops.',
      commonTasks: ['Open morning brief', 'Upload a day file', 'Ask about the brief on that page'],
      relatedRoutes: ['/admin/retail', '/admin/retail/upload', '/admin/retail/locations'],
      suggestedChips: [
        'What is the morning brief?',
        'Where do I upload store files?',
        'Is retail Ask the same as this help chat?',
      ],
    },
  },
  {
    prefix: '/admin/billing',
    info: {
      featureKey: 'platform-bill',
      label: 'Billing',
      summary: 'Platform software fees for this organization.',
      commonTasks: ['View what is owed'],
      relatedRoutes: ['/admin/billing'],
      suggestedChips: ['Is this ticket revenue or platform fees?'],
    },
  },
  {
    prefix: '/admin/platform-billing/plans',
    info: {
      featureKey: 'platform-plans',
      label: 'Billing Plans',
      summary: 'Fee catalog used to charge tenants for the software.',
      commonTasks: ['Edit a platform fee plan'],
      relatedRoutes: ['/admin/platform-billing/plans', '/admin/platform-billing'],
      suggestedChips: ['Where is the platform fee catalog?'],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin/platform-billing',
    info: {
      featureKey: 'billing-area',
      label: 'Billing Area',
      summary: 'Who pays, what the subscription covers, and the charge ledger.',
      commonTasks: ['Open the charge ledger', 'See which organization pays'],
      relatedRoutes: ['/admin/platform-billing', '/admin/platform-billing/plans'],
      suggestedChips: ['What is the billing area?'],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin/satellite-domains',
    info: {
      featureKey: 'satellite-domains',
      label: 'Satellite Domains',
      summary: 'Register custom public domains that authenticate through the hub.',
      commonTasks: ['Add a hostname', 'Link tenantId', 'Enable when DNS and Clerk are ready'],
      relatedRoutes: ['/admin/satellite-domains', '/admin/tenant-management/organizations'],
      suggestedChips: ['How do I add a satellite domain?', 'Why must tenantId match?'],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin/platform-health',
    info: {
      featureKey: 'platform-health',
      label: 'Platform health',
      summary: 'Healthy, failed, and not running apps in Dev and Prod.',
      commonTasks: ['See which apps failed', 'Refresh Dev and Prod checks'],
      relatedRoutes: ['/admin/platform-health'],
      suggestedChips: ['Which apps are not running?', 'How do I see Dev and Prod health?'],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin/onboarding-requests',
    info: {
      featureKey: 'onboarding-requests',
      label: 'Onboarding Requests',
      summary: 'Approve new customer applications and create tenants.',
      commonTasks: ['Review a request', 'Approve and set site type'],
      relatedRoutes: ['/admin/onboarding-requests'],
      suggestedChips: ['How do I approve an onboarding request?'],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin/tenant-management/suspensions',
    info: {
      featureKey: 'tenant-suspensions',
      label: 'Suspend Sites',
      summary:
        'Turn off a tenant ID\'s public website, its admin and retail dashboards, or both, for example after missed payments. A whole organization is suspended from its organization page.',
      commonTasks: [
        'Suspend a tenant ID website',
        'Turn off dashboard access for a tenant',
        'Suspend every site in an organization',
        'Re-enable a suspended site',
      ],
      relatedRoutes: ['/admin/tenant-management/suspensions', '/admin/tenant-management/organizations'],
      suggestedChips: [
        'How do I turn off a tenant website for missed payments?',
        'How do I suspend a whole organization?',
        'What do visitors see on a suspended site?',
      ],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin/tenant-management/organizations',
    info: {
      featureKey: 'tenant-organizations',
      label: 'Organizations',
      summary: 'Create and edit tenant organizations.',
      commonTasks: ['Create an organization', 'Note the tenantId'],
      relatedRoutes: ['/admin/tenant-management/organizations', '/admin/tenant-management/settings'],
      suggestedChips: ['How do I create a new organization?'],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin/tenant-management/settings',
    info: {
      featureKey: 'tenant-settings',
      label: 'Tenant Settings',
      summary:
        'Per-site settings in five tabs: General (contact, social links, registration, homepage sections, header menu), Integrations, Limits, Customization (CSS/JS, email header and footer, brand colors, tenant logo), and Homepage Hero.',
      commonTasks: [
        'Upload or replace the tenant logo',
        'Update social media links',
        'Choose header menu items',
        'Set default hero images',
      ],
      relatedRoutes: ['/admin/tenant-management/settings'],
      suggestedChips: [
        'How do I update the logo?',
        'Where do I add social media links?',
        'How do I set default hero images?',
      ],
    },
  },
  {
    prefix: '/admin/tenant-management',
    info: {
      featureKey: 'tenant-organizations',
      label: 'Tenant Management',
      summary: 'Platform tools for organizations and settings.',
      commonTasks: ['Manage organizations', 'Open settings'],
      relatedRoutes: [
        '/admin/tenant-management/organizations',
        '/admin/tenant-management/settings',
      ],
      suggestedChips: ['What can I do under Tenant Management?'],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin/polls',
    info: {
      featureKey: 'poll-management',
      label: 'Poll Management',
      summary: 'Create polls and collect responses on the public site.',
      commonTasks: ['Create a poll', 'Set open dates'],
      relatedRoutes: ['/admin/polls'],
      suggestedChips: ['How do I create a poll?'],
    },
  },
  {
    prefix: '/admin/focus-groups',
    info: {
      featureKey: 'focus-groups',
      label: 'Focus Groups',
      summary: 'Discussion circles and attached events.',
      commonTasks: ['Create a focus group', 'Attach events'],
      relatedRoutes: ['/admin/focus-groups'],
      suggestedChips: ['What are focus groups for?'],
    },
  },
  {
    prefix: '/admin/team-groups',
    info: {
      featureKey: 'team-groups',
      label: 'Squad groups',
      summary: 'Containers for sports clubs or bands.',
      commonTasks: ['Create a squad group'],
      relatedRoutes: ['/admin/team-groups', '/admin/team-members'],
      suggestedChips: ['How do I create a squad?'],
    },
  },
  {
    prefix: '/admin/team-members',
    info: {
      featureKey: 'team-members',
      label: 'Squad roster',
      summary: 'People inside a squad and their profiles.',
      commonTasks: ['Add a player or member', 'Assign a squad group'],
      relatedRoutes: ['/admin/team-members', '/admin/team-groups'],
      suggestedChips: ['How do I add someone to a squad?'],
    },
  },
  {
    prefix: '/admin/tournaments',
    info: {
      featureKey: 'tournaments',
      label: 'Tournaments',
      summary: 'Seasons or cups for sports-team sites.',
      commonTasks: ['Create a tournament'],
      relatedRoutes: ['/admin/tournaments'],
      suggestedChips: ['How do I create a tournament?'],
    },
  },
  {
    prefix: '/admin/manual-payments',
    info: {
      featureKey: 'manual-payments',
      label: 'Manual Payments',
      summary:
        'Offline payment requests (Zelle, Venmo, Cash App, etc.): method, handle, proof, Mark Received / Cancel / Void. Related to but not the same as the event Tickets list.',
      commonTasks: [
        'Mark an offline payment received',
        'Filter REQUESTED payments',
        'View proof of payment',
      ],
      relatedRoutes: ['/admin/manual-payments', '/admin/events', '/admin/manage-events'],
      suggestedChips: [
        'When do I use Manual Payments vs Tickets list?',
        'What statuses do manual payments use?',
        'What does Mark Received do?',
      ],
    },
  },
  {
    prefix: '/admin/official-documents',
    info: {
      featureKey: 'official-documents',
      label: 'Official Documents',
      summary: 'Bylaws and notices for the public documents area.',
      commonTasks: ['Upload a document', 'Pick a category'],
      relatedRoutes: ['/admin/official-documents', '/admin/official-document-categories'],
      suggestedChips: ['How do I publish an official document?'],
    },
  },
  {
    prefix: '/admin/homepage-cache',
    info: {
      featureKey: 'homepage-cache',
      label: 'Homepage Cache',
      summary: 'Refresh cached homepage content when the public page looks stale.',
      commonTasks: ['Refresh cache after content changes'],
      relatedRoutes: ['/admin/homepage-cache'],
      suggestedChips: ['When should I refresh homepage cache?'],
    },
  },
  {
    prefix: '/admin/facilities/export',
    info: {
      featureKey: 'facility-rentals',
      label: 'Facility Rentals — Export Excel',
      summary:
        'Download facility bookings to Excel for a month, year, FY Apr–Mar, or custom range (max 365 days). Optional space and status filters.',
      commonTasks: [
        'Export bookings for a month',
        'Export a custom date range (max 365 days)',
        'Filter export by space or status',
      ],
      relatedRoutes: [
        '/admin/facilities',
        '/admin/facilities/export',
        '/admin/facility-manual-payments',
      ],
      suggestedChips: [
        'How do I export facility bookings to Excel?',
        'What is the max export date range?',
      ],
    },
  },
  {
    prefix: '/admin/facilities/spaces',
    info: {
      featureKey: 'facility-rentals',
      label: 'Facility Rentals — space methods',
      summary:
        'Per-space manual payment methods (Zelle, Venmo, cash, check). Configure after setting Payment flow to Manual only on the Spaces tab.',
      commonTasks: [
        'Configure Payment Methods for a space',
        'Enable Zelle or Venmo for hall deposits',
      ],
      relatedRoutes: [
        '/admin/facilities',
        '/admin/facility-manual-payments',
        '/admin/facilities/spaces',
      ],
      suggestedChips: [
        'How do I turn on manual payments for a hall?',
        'Where do I configure Zelle for a space?',
      ],
    },
  },
  {
    prefix: '/admin/facility-manual-payments',
    info: {
      featureKey: 'facility-rentals',
      label: 'Facility manual payments',
      summary:
        'Offline deposit inbox for facility bookings. Mark Received confirms the linked booking when the API is live. Not event Manual Payments.',
      commonTasks: [
        'Mark a facility deposit as Received',
        'Filter facility manual payments by space',
        'Open a payment detail page',
      ],
      relatedRoutes: [
        '/admin/facilities',
        '/admin/facility-manual-payments',
        '/admin/facilities/export',
      ],
      suggestedChips: [
        'How do I mark a facility deposit as received?',
        'Where is the facility manual payments inbox?',
      ],
    },
  },
  {
    prefix: '/admin/facilities',
    info: {
      featureKey: 'facility-rentals',
      label: 'Facility Rentals',
      summary:
        'Spaces, rate plans, blackouts, Calendar, booking inbox, Export Excel, and facility manual payments. Public requests at /facilities or hub /t/<tenantId>/facilities. Not Calendly; not School Facilities brochure.',
      commonTasks: [
        'Add a rentable space',
        'Set Payment flow to Manual only and Configure Payment Methods',
        'Create booking on behalf of a customer',
        'Upload Email header image for a space',
        'Add a rate plan and deposit',
        'Block dates with a blackout',
        'Approve or deny a booking request',
        'Export Excel (max 365 days)',
        'Open facility manual payments inbox',
      ],
      relatedRoutes: [
        '/admin/facilities',
        '/admin/facilities/export',
        '/admin/facility-manual-payments',
        '/facilities',
      ],
      suggestedChips: [
        'How do I approve a rental request?',
        'How do I enable Manual only for a space?',
        'How do I export facility bookings to Excel?',
        'Do I need Calendly for facility rentals?',
        'Where do public requesters book?',
      ],
    },
  },
  {
    prefix: '/admin/school',
    info: {
      featureKey: 'school-site',
      label: 'School site',
      summary: 'Teachers, departments, facilities, campus pages, highlights, and fee invoices.',
      commonTasks: ['Add a teacher with email and phone', 'Create a fee invoice', 'Publish a campus page'],
      relatedRoutes: ['/admin/school'],
      suggestedChips: ['How do I add a teacher?', 'Where do school fee contacts go?'],
    },
  },
  {
    prefix: '/admin/leagues',
    info: {
      featureKey: 'leagues',
      label: 'Leagues',
      summary: 'Clubs, match results, and standings.',
      commonTasks: ['Record a result', 'Review standings'],
      relatedRoutes: ['/admin/leagues', '/admin/squads'],
      suggestedChips: ['Where do I enter league results?'],
    },
  },
  {
    prefix: '/admin/match-cards',
    info: {
      featureKey: 'match-cards',
      label: 'Matches & fixtures',
      summary: 'Fixture and result cards on a sports club site: teams, logos, date, kickoff time with time zone, league, score.',
      commonTasks: ['Add an upcoming fixture with kickoff time', 'Record a result', 'Hide a match card'],
      relatedRoutes: ['/admin/match-cards', '/admin/leagues'],
      suggestedChips: ['How do I set the kickoff time zone?'],
    },
  },
  {
    prefix: '/admin/squads',
    info: {
      featureKey: 'squad-membership',
      label: 'Squad membership',
      summary: 'Put one player on more than one squad.',
      commonTasks: ['Add a player to another squad'],
      relatedRoutes: ['/admin/squads', '/admin/team-members', '/admin/team-groups'],
      suggestedChips: ['How do I put a player on two squads?'],
    },
  },
  {
    prefix: '/admin/event-featured-performers',
    info: {
      featureKey: 'global-performers',
      label: 'Global Performers',
      summary: 'Shared performers that can be attached to many events.',
      commonTasks: ['Add a performer', 'Search by name or stage name'],
      relatedRoutes: ['/admin/event-featured-performers'],
      suggestedChips: ['Where do shared performers live?'],
    },
  },
  {
    prefix: '/admin/event-contacts',
    info: {
      featureKey: 'global-contacts',
      label: 'Global Contacts',
      summary: 'Shared event contacts with name, phone, and email.',
      commonTasks: ['Add a contact', 'Search contacts'],
      relatedRoutes: ['/admin/event-contacts'],
      suggestedChips: ['Where do I store an event contact phone number?'],
    },
  },
  {
    prefix: '/admin/event-emails',
    info: {
      featureKey: 'global-emails',
      label: 'Global Emails',
      summary: 'Shared email addresses reused on events.',
      commonTasks: ['Add a shared email'],
      relatedRoutes: ['/admin/event-emails', '/admin/tenant-email-addresses'],
      suggestedChips: ['Is Global Emails the same as Bulk Email?'],
    },
  },
  {
    prefix: '/admin/event-program-directors',
    info: {
      featureKey: 'global-directors',
      label: 'Global Directors',
      summary: 'Shared program directors that can be attached to many events.',
      commonTasks: ['Add a program director'],
      relatedRoutes: ['/admin/event-program-directors'],
      suggestedChips: ['Where do program directors live?'],
    },
  },
  {
    prefix: '/admin/access-catalogs/access-roles',
    info: {
      featureKey: 'access-roles',
      label: 'Access roles',
      summary: 'Shared role names that can open the admin menu.',
      commonTasks: ['Add an access role'],
      relatedRoutes: ['/admin/access-catalogs/access-roles'],
      suggestedChips: ['Where are admin access roles defined?'],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin/access-catalogs/site-types',
    info: {
      featureKey: 'site-types',
      label: 'Site types',
      summary: 'Event, church, sports, school, retail, and other organization site kinds.',
      commonTasks: ['Add a site type'],
      relatedRoutes: ['/admin/access-catalogs/site-types'],
      suggestedChips: ['What does site type control?'],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin/access-catalogs/retailer-size-bands',
    info: {
      featureKey: 'retailer-size-bands',
      label: 'Size bands',
      summary: 'Single, mid, and enterprise sizes for each shop kind.',
      commonTasks: ['Add a size band'],
      relatedRoutes: ['/admin/access-catalogs/retailer-size-bands'],
      suggestedChips: ['What is a retailer size band?'],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin/access-catalogs/recommendation-categories',
    info: {
      featureKey: 'recommendation-categories',
      label: 'Recommendation categories',
      summary: 'Kinds of cards on the retail morning list.',
      commonTasks: ['Add a recommendation category'],
      relatedRoutes: ['/admin/access-catalogs/recommendation-categories'],
      suggestedChips: ['Where are morning-brief card kinds defined?'],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin/roster-catalogs/sports-categories',
    info: {
      featureKey: 'sports-categories',
      label: 'Sports categories',
      summary: 'Sports that can be shown on a squad member.',
      commonTasks: ['Add a sport'],
      relatedRoutes: ['/admin/roster-catalogs/sports-categories', '/admin/team-members'],
      suggestedChips: ['Where do I add a sport for squad members?'],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin/access-catalogs',
    info: {
      featureKey: 'access-catalogs',
      label: 'Access catalogs',
      summary: 'Shared dropdown lists for roles, site types, shop packs, and related catalogs. Retailer types are on this page.',
      commonTasks: ['Open a catalog', 'Edit retailer types'],
      relatedRoutes: ['/admin/access-catalogs', '/admin/access-catalogs/site-types', '/admin/access-catalogs/access-roles'],
      suggestedChips: ['Where are site types and shop packs?'],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin/tenant-management/test',
    info: {
      featureKey: 'tenant-test',
      label: 'Test CRUD',
      summary: 'Try tenant record API calls. Not a customer workflow.',
      commonTasks: ['Run a test record call'],
      relatedRoutes: ['/admin/tenant-management/test'],
      suggestedChips: ['What is Test CRUD for?'],
      platformOnly: true,
    },
  },
  {
    prefix: '/admin',
    info: {
      featureKey: 'admin-home',
      label: 'Admin Home',
      summary: 'Dashboard of admin tools for the selected organization.',
      commonTasks: ['Open a tool tile', 'Search features', 'Change workspace'],
      relatedRoutes: ['/admin'],
      suggestedChips: [
        'How do I upload media for an event?',
        'How do I promote a user to ADMIN?',
        'Where do I create an event?',
        'What is Retail morning brief?',
      ],
    },
  },
];

/** Resolve the best route info for a pathname (longest matching prefix). */
/** Longest-prefix route-map entry (prefix + info) for a pathname, or null. */
export function resolveRouteEntry(
  pathname: string | null | undefined,
): { prefix: string; info: AdminHelpRouteInfo } | null {
  const path = (pathname || '').split('?')[0] || '';
  if (!path.startsWith('/admin')) return null;
  let best: { prefix: string; info: AdminHelpRouteInfo } | null = null;
  for (const entry of ROUTE_ENTRIES) {
    const matches =
      path === entry.prefix ||
      path.startsWith(`${entry.prefix}/`) ||
      (entry.prefix === '/admin' && (path === '/admin' || path === '/admin/'));
    if (!matches) continue;
    if (!best || entry.prefix.length > best.prefix.length) best = entry;
  }
  return best;
}

export function resolveRouteInfo(pathname: string | null | undefined): AdminHelpRouteInfo | null {
  const path = (pathname || '').split('?')[0] || '';
  if (!path.startsWith('/admin')) return null;

  let best: { prefix: string; info: AdminHelpRouteInfo } | null = null;
  for (const entry of ROUTE_ENTRIES) {
    const matches =
      path === entry.prefix ||
      path.startsWith(`${entry.prefix}/`) ||
      (entry.prefix === '/admin' && (path === '/admin' || path === '/admin/'));
    if (!matches) continue;
    if (!best || entry.prefix.length > best.prefix.length) {
      best = entry;
    }
  }
  return best?.info ?? null;
}

export function suggestedChipsForPath(
  pathname: string | null | undefined,
  isPlatformSuperAdmin: boolean,
): string[] {
  const route = resolveRouteInfo(pathname);
  if (!route) {
    return ['How do I find the right admin tool?', 'How do I create an event?'];
  }
  if (route.platformOnly && !isPlatformSuperAdmin) {
    return [
      'How do I upload media for an event?',
      'How do I promote a user to ADMIN?',
      'Where do I create an event?',
    ];
  }
  return route.suggestedChips;
}
