// src/lib/pdf/user-manual-pdf.tsx
// Server-side only — used in API routes via renderToBuffer.
import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer
} from '@react-pdf/renderer'

const BLUE = '#2563EB'
const DARK = '#111827'
const MID = '#374151'
const MUTED = '#6B7280'
const BORDER = '#E5E7EB'
const BG_LIGHT = '#F3F4F6'
const BG_BLUE = '#EFF6FF'
const WHITE = '#FFFFFF'

const styles = StyleSheet.create({
  page: {
    fontFamily: 'Helvetica',
    fontSize: 10,
    color: DARK,
    paddingTop: 48,
    paddingBottom: 56,
    paddingHorizontal: 48
  },

  // Cover page
  coverPage: {
    fontFamily: 'Helvetica',
    fontSize: 10,
    color: WHITE,
    backgroundColor: BLUE,
    padding: 0
  },
  coverTop: {
    backgroundColor: BLUE,
    padding: 60,
    flex: 1,
    justifyContent: 'center'
  },
  coverTag: {
    fontSize: 9,
    color: '#BFDBFE',
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: 16
  },
  coverTitle: {
    fontSize: 32,
    fontFamily: 'Helvetica-Bold',
    color: WHITE,
    lineHeight: 1.2,
    marginBottom: 12
  },
  coverSubtitle: {
    fontSize: 14,
    color: '#BFDBFE',
    marginBottom: 40
  },
  coverDivider: {
    width: 48,
    height: 3,
    backgroundColor: '#93C5FD',
    marginBottom: 40
  },
  coverMeta: {
    fontSize: 9,
    color: '#93C5FD'
  },
  coverBottom: {
    backgroundColor: '#1D4ED8',
    padding: 24,
    paddingHorizontal: 60
  },
  coverNote: {
    fontSize: 9,
    color: '#BFDBFE'
  },

  // Section header band
  sectionBand: {
    backgroundColor: BLUE,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 20,
    borderRadius: 4
  },
  sectionTag: {
    fontSize: 8,
    color: '#BFDBFE',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 3
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Helvetica-Bold',
    color: WHITE
  },

  // Chapter headings
  chapterHeading: {
    fontSize: 13,
    fontFamily: 'Helvetica-Bold',
    color: BLUE,
    marginTop: 20,
    marginBottom: 8,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#DBEAFE'
  },

  // Sub-headings
  subHeading: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    color: MID,
    marginTop: 10,
    marginBottom: 4
  },

  // Body
  body: {
    fontSize: 10,
    color: MID,
    lineHeight: 1.5,
    marginBottom: 6
  },

  // Bullet list
  bulletRow: {
    flexDirection: 'row',
    marginBottom: 4,
    paddingLeft: 4
  },
  bullet: {
    fontSize: 10,
    color: BLUE,
    marginRight: 6,
    marginTop: 1
  },
  bulletText: {
    flex: 1,
    fontSize: 10,
    color: MID,
    lineHeight: 1.5
  },

  // Role/definition rows
  defRow: {
    flexDirection: 'row',
    marginBottom: 5,
    paddingLeft: 4
  },
  defLabel: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    color: DARK,
    width: 110,
    paddingTop: 1
  },
  defValue: {
    flex: 1,
    fontSize: 9,
    color: MID,
    lineHeight: 1.4
  },

  // Tip/note box
  tipBox: {
    backgroundColor: BG_BLUE,
    borderLeftWidth: 3,
    borderLeftColor: BLUE,
    padding: 10,
    marginTop: 8,
    marginBottom: 10,
    borderRadius: 2
  },
  tipLabel: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: BLUE,
    textTransform: 'uppercase',
    marginBottom: 3
  },
  tipText: {
    fontSize: 9,
    color: '#1E40AF',
    lineHeight: 1.4
  },

  // Numbered step
  stepRow: {
    flexDirection: 'row',
    marginBottom: 6,
    paddingLeft: 4
  },
  stepNum: {
    width: 18,
    height: 18,
    backgroundColor: BLUE,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginTop: 1
  },
  stepNumText: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: WHITE
  },
  stepText: {
    flex: 1,
    fontSize: 10,
    color: MID,
    lineHeight: 1.5,
    paddingTop: 2
  },

  // Info row (label: value in a grey box)
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
    marginTop: 4
  },
  infoChip: {
    backgroundColor: BG_LIGHT,
    borderRadius: 4,
    paddingVertical: 6,
    paddingHorizontal: 10
  },
  infoChipLabel: {
    fontSize: 7,
    color: MUTED,
    textTransform: 'uppercase',
    marginBottom: 2
  },
  infoChipValue: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    color: DARK
  },

  // Footer
  footer: {
    position: 'absolute',
    bottom: 24,
    left: 48,
    right: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: BORDER,
    paddingTop: 8
  },
  footerLeft: {
    fontSize: 8,
    color: MUTED
  },
  footerRight: {
    fontSize: 8,
    color: MUTED
  }
})

function Footer({ section }: { section: string }) {
  return (
    <View style={styles.footer} fixed>
      <Text style={styles.footerLeft}>Minato — User Guide</Text>
      <Text style={styles.footerRight}>{section}</Text>
    </View>
  )
}

function Bullet({ children }: { children: string }) {
  return (
    <View style={styles.bulletRow}>
      <Text style={styles.bullet}>•</Text>
      <Text style={styles.bulletText}>{children}</Text>
    </View>
  )
}

function Step({ n, children }: { n: number; children: string }) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepNum}>
        <Text style={styles.stepNumText}>{n}</Text>
      </View>
      <Text style={styles.stepText}>{children}</Text>
    </View>
  )
}

function Def({ label, children }: { label: string; children: string }) {
  return (
    <View style={styles.defRow}>
      <Text style={styles.defLabel}>{label}</Text>
      <Text style={styles.defValue}>{children}</Text>
    </View>
  )
}

function Tip({ children }: { children: string }) {
  return (
    <View style={styles.tipBox}>
      <Text style={styles.tipLabel}>Tip</Text>
      <Text style={styles.tipText}>{children}</Text>
    </View>
  )
}

export function UserManualDocument() {
  return (
    <Document title='Minato — User Guide'>
      {/* ── COVER PAGE ── */}
      <Page size='A4' style={styles.coverPage}>
        <View style={styles.coverTop}>
          <Text style={styles.coverTag}>User Guide</Text>
          <Text style={styles.coverTitle}>Minato</Text>
          <Text style={styles.coverSubtitle}>For Companies and Workers</Text>
          <View style={styles.coverDivider} />
          <Text style={styles.coverMeta}>
            Contains: Company Guide · Worker Guide · Minato Team Guide
          </Text>
        </View>
        <View style={styles.coverBottom}>
          <Text style={styles.coverNote}>
            This guide covers all features of the Minato platform. Keep it to
            hand for reference. For support, contact your system administrator.
          </Text>
        </View>
      </Page>

      {/* ── COMPANY GUIDE ── */}
      <Page size='A4' style={styles.page}>
        <Footer section='Company Guide' />

        <View style={styles.sectionBand}>
          <Text style={styles.sectionTag}>Section 1</Text>
          <Text style={styles.sectionTitle}>Company Guide</Text>
        </View>

        <Text style={styles.body}>
          This section is for people who look after health and safety in their
          company. The menu on the left only shows the pages you are allowed to
          use.
        </Text>

        <Text style={styles.chapterHeading}>1.1 Access Levels and Users</Text>
        <Text style={styles.body}>
          Everyone can read and sign the documents given to them. Each level
          below adds more.
        </Text>
        <View style={{ marginBottom: 10 }}>
          <Def label='Worker'>Reads and signs only.</Def>
          <Def label='Supervisor'>
            Also creates and edits risk assessments, sees who in the team has
            signed, and views files.
          </Def>
          <Def label='Manager'>
            Everything a Supervisor can do, and also completes and assigns risk
            assessments and manages files.
          </Def>
          <Def label='Company admin'>
            Can do everything for the company, including managing users.
          </Def>
        </View>
        <Text style={styles.body}>
          You can also tick single items for a person, such as "Manage users".
          Their level then shows as Custom. To add someone, open Users and click
          "Add user".
        </Text>
        <Bullet>
          With an email address: they are sent a link to set their password. The
          link lasts 7 days, and you can send it again.
        </Bullet>
        <Bullet>
          Without an email address: choose a line manager, who gets their
          messages. They sign using your company's sign-off link (see 2.5). Ask
          Minato for the link.
        </Bullet>
        <Bullet>
          When someone leaves, choose "Deactivate". They can no longer sign in
          or sign, and their signed records are kept.
        </Bullet>
        <Text style={styles.body}>
          You cannot change your own access, or give access you do not have.
          Only a company admin can change another company admin.
        </Text>

        <Text style={styles.chapterHeading}>1.2 Files</Text>
        <Text style={styles.body}>
          Files is your company's own folder. No other company can see it. If
          you can manage files, you can add folders, upload, rename, move,
          delete and share. PDFs and pictures open on screen. Other files
          download. The "Completed Forms" folder holds signed records and cannot
          be changed.
        </Text>
      </Page>

      <Page size='A4' style={styles.page}>
        <Footer section='Company Guide' />

        <Text style={styles.chapterHeading}>
          1.3 Drafting a Risk Assessment
        </Text>
        <Text style={styles.body}>
          Open "Risk assessments". There are three ways to start.
        </Text>
        <Bullet>
          Library: search, click "Preview" to read one, then "Use for my
          company". You get your own copy to change.
        </Bullet>
        <Bullet>
          Blank: click "New blank risk assessment" and name the activity.
        </Bullet>
        <Bullet>
          AI: click "Draft with AI" and describe the work. It can take up to two
          minutes. Do not enter names or health details.
        </Bullet>
        <Text style={styles.body}>
          An AI draft is only a starting point. Check that nothing is missing
          and that each control is really in place. AI never scores a risk: you
          do. Your plan limits how many AI drafts and library copies you can
          use.
        </Text>

        <Text style={styles.chapterHeading}>1.4 Completing and Changing</Text>
        <Text style={styles.body}>
          Before you can complete a risk assessment, it needs the company name,
          the location, a review period and at least one hazard. Each hazard
          needs both of its ratings, each made up of likelihood and severity.
        </Text>
        <View style={{ marginTop: 6, marginBottom: 10 }}>
          <Step n={1}>Add the details and ratings, then save.</Step>
          <Step n={2}>
            Click "Complete". Anything still missing is listed for you.
          </Step>
          <Step n={3}>
            Confirm the assessment is suitable and sufficient. Your name and the
            date are recorded.
          </Step>
        </View>
        <Text style={styles.body}>
          To change a completed risk assessment, click "Edit" and save. Workers
          keep signing the old version until you complete the changes. You must
          then give a reason, and it becomes a new version. "Discard changes"
          drops your edits. If nothing has changed at review time, click
          "Reviewed, no changes".
        </Text>

        <Text style={styles.chapterHeading}>1.5 Assigning</Text>
        <Text style={styles.body}>
          Open a completed risk assessment and click "Assign". You can set a due
          date, how often it must be signed again, and which job roles it
          applies to. Tick "Auto-enroll matching employees" to include people
          who join later. After a new version, people who had the old one are
          asked to sign again. "Team compliance" shows who has signed.
        </Text>
        <Tip>
          Completing and assigning need the Manager level or above. A Supervisor
          can write a draft and ask a Manager to complete it.
        </Tip>
      </Page>

      {/* ── WORKER GUIDE ── */}
      <Page size='A4' style={styles.page}>
        <Footer section='Worker Guide' />

        <View style={styles.sectionBand}>
          <Text style={styles.sectionTag}>Section 2</Text>
          <Text style={styles.sectionTitle}>Worker Guide</Text>
        </View>

        <Text style={styles.body}>
          This section is for workers who need to sign health and safety
          documents. You may access the Minato platform by logging in with your
          account, or by using the kiosk link provided by your employer — you do
          not need both.
        </Text>

        {/* Signing in */}
        <Text style={styles.chapterHeading}>2.1 Signing In</Text>
        <Text style={styles.body}>
          Open the Minato platform address given to you by your administrator.
          Enter your email address and password, then click "Sign In".
        </Text>

        <Text style={styles.subHeading}>Forgotten password</Text>
        <Text style={styles.body}>
          Click "Forgot your password?" on the sign-in page. Enter your email
          address and a reset link will be sent to your inbox. The link expires
          after one hour.
        </Text>

        <Tip>
          If you do not have an account or email address, ask your employer for
          the kiosk link — see section 2.5.
        </Tip>

        {/* My Documents */}
        <Text style={styles.chapterHeading}>2.2 Your Documents</Text>
        <Text style={styles.body}>
          After signing in, click "My documents" in the menu on the left. You
          will see a list of all documents assigned to you, showing the title, a
          description, and the due date where applicable. Documents past their
          due date are marked as overdue.
        </Text>

        {/* Signing a document */}
        <Text style={styles.chapterHeading}>2.3 Signing a Document</Text>
        <Text style={styles.body}>
          Click on a document from your list to open it, then follow these
          steps:
        </Text>
        <View style={{ marginTop: 6, marginBottom: 10 }}>
          <Step n={1}>
            Fill in any fields shown on the form. Fields marked with * are
            required.
          </Step>
          <Step n={2}>
            If comprehension questions appear, select your answers. You must
            answer all questions correctly before you can sign. If an answer is
            wrong, you will be told which question to revisit.
          </Step>
          <Step n={3}>
            Type your full name, sign in the box and enter your password.
          </Step>
          <Step n={4}>
            Click "Submit &amp; Complete". A PDF record is saved automatically.
          </Step>
        </View>

        <Text style={styles.subHeading}>Signing a risk assessment</Text>
        <Text style={styles.body}>
          Read the whole risk assessment, then tick "I have read this risk
          assessment". The questions and signature box then appear. A copy of
          the risk assessment is kept with your signed record.
        </Text>

        <Text style={styles.body}>
          Once you have signed a document it moves to your completed list. You
          may be asked to sign it again if it changes or is due for renewal.
        </Text>

        {/* Profile */}
        <Text style={styles.chapterHeading}>2.4 Your Profile</Text>
        <Text style={styles.body}>
          Click your name in the top right corner, then select "Profile". You
          can view your account details and, depending on what your
          administrator has enabled, update your display name, email address,
          and job role.
        </Text>

        <Text style={styles.subHeading}>Changing your password</Text>
        <Text style={styles.body}>
          On the Profile page, scroll to "Change Password". Enter your current
          password, then your new password twice, and click "Change Password".
        </Text>

        {/* Kiosk */}
        <Text style={styles.chapterHeading}>2.5 Kiosk Sign-Off</Text>
        <Text style={styles.body}>
          If you do not have a Minato platform account, your employer will give
          you a link or a QR code printed at the workplace. Open this link on
          any phone or computer — no password is needed.
        </Text>

        <View style={{ marginTop: 6, marginBottom: 10 }}>
          <Step n={1}>
            Select your name from the dropdown list on the kiosk page.
          </Step>
          <Step n={2}>
            Your outstanding documents will appear below your name. Choose the
            one you need to sign.
          </Step>
          <Step n={3}>
            If asked, confirm who you are with your employee number or date of
            birth.
          </Step>
          <Step n={4}>
            Read the document, fill in any fields and answer any questions. Then
            type your name and sign.
          </Step>
          <Step n={5}>
            Click "Sign off document". You will see a confirmation screen.
          </Step>
        </View>

        <Text style={styles.body}>
          You can sign multiple documents in one visit — after each one, you
          will be returned to the kiosk page to select your name again.
        </Text>

        <Tip>
          The kiosk page is public — anyone with the link can use it. Do not
          select another person's name. Your employer monitors who signs each
          document.
        </Tip>

        {/* Quick reference */}
        <Text style={styles.chapterHeading}>Quick Reference</Text>
        <View style={styles.infoGrid}>
          <View style={styles.infoChip}>
            <Text style={styles.infoChipLabel}>Sign in</Text>
            <Text style={styles.infoChipValue}>
              Minato web address, then email and password
            </Text>
          </View>
          <View style={styles.infoChip}>
            <Text style={styles.infoChipLabel}>My documents</Text>
            <Text style={styles.infoChipValue}>"My documents" in the menu</Text>
          </View>
          <View style={styles.infoChip}>
            <Text style={styles.infoChipLabel}>Reset password</Text>
            <Text style={styles.infoChipValue}>
              "Forgot your password?" on sign-in
            </Text>
          </View>
          <View style={styles.infoChip}>
            <Text style={styles.infoChipLabel}>No account?</Text>
            <Text style={styles.infoChipValue}>
              Use kiosk link from employer
            </Text>
          </View>
        </View>
      </Page>

      {/* ── ADMIN GUIDE ── */}
      <Page size='A4' style={styles.page}>
        <Footer section='Minato Team Guide' />

        <View style={styles.sectionBand}>
          <Text style={styles.sectionTag}>Section 3</Text>
          <Text style={styles.sectionTitle}>Minato Team Guide</Text>
        </View>

        <Text style={styles.body}>
          This section is for owner admins in the Minato team, who manage the
          library, customer companies and their sign-offs. To help a customer
          with their own pages, open their company and click "Open workspace".
          Your changes are logged under your name, and you cannot sign for them.
        </Text>

        {/* Templates */}
        <Text style={styles.chapterHeading}>3.1 Templates</Text>
        <Text style={styles.body}>
          Templates are the reusable document definitions. Create a template
          once and assign it to any number of client companies. Templates can
          include form fields (to capture information) and comprehension
          questions (to confirm understanding).
        </Text>

        <Text style={styles.subHeading}>Creating a template</Text>
        <Text style={styles.body}>
          Click "New Template", enter a title and description, then save. You
          can add form fields and comprehension questions immediately or return
          to edit them later — neither action creates a new version.
        </Text>

        <Text style={styles.subHeading}>Form fields</Text>
        <Text style={styles.body}>
          Form fields collect information from the worker when they sign.
          Supported field types are:
        </Text>
        <Bullet>Text — a single line of text</Bullet>
        <Bullet>Text area — a longer multi-line response</Bullet>
        <Bullet>Date — a date picker</Bullet>
        <Bullet>Checkbox — a yes/no tick box</Bullet>
        <Text style={[styles.body, { marginTop: 4 }]}>
          Mark a field as "Required" to prevent sign-off unless it is filled in.
          Use conditional logic to show a field only when another checkbox is
          ticked — useful for follow-up questions.
        </Text>

        <Text style={styles.subHeading}>Comprehension questions</Text>
        <Text style={styles.body}>
          Add multiple-choice questions that the worker must answer correctly
          before they can sign. Wrong answers are flagged, and the worker must
          correct them to proceed. The correct answers are never shown to the
          worker.
        </Text>

        <Text style={styles.subHeading}>
          Editing vs. publishing a new version
        </Text>
        <Bullet>
          Edit — for corrections and improvements that do not require workers to
          re-sign. Existing completions are unaffected.
        </Bullet>
        <Bullet>
          Publish New Version — when the document content changes in a
          meaningful way. This creates a fresh sign-off cycle for all assigned
          companies. Workers who already signed the old version must sign the
          new one too. Old completions remain as historical records.
        </Bullet>

        <Tip>
          Use "Edit" for typo fixes and small clarifications. Use "Publish New
          Version" when the document's requirements or procedures have changed
          and workers need to acknowledge the new content.
        </Tip>

        {/* Companies & Assignments */}
        <Text style={styles.chapterHeading}>
          3.2 Companies &amp; Assignments
        </Text>
        <Text style={styles.body}>
          Each client company has its own page accessible from the Companies
          section. This is where you control which documents that company's
          workers need to sign.
        </Text>

        <Text style={styles.subHeading}>Assigning a template to a company</Text>
        <Text style={styles.body}>
          On the company page, click "Assign Template". Select the template and
          optionally set:
        </Text>
        <Bullet>
          Due date — the deadline by which workers must sign. Overdue
          assignments are flagged clearly.
        </Bullet>
        <Bullet>
          Target job roles — restrict the assignment so only workers with
          matching job roles see it. Leave blank to include everyone.
        </Bullet>

        <Text style={styles.subHeading}>Individual assignments</Text>
        <Text style={styles.body}>
          For documents that only one specific person needs to sign, use "Assign
          to User" in the Individual User Templates section on the company page.
        </Text>

        <Text style={styles.subHeading}>Kiosk sign-off link</Text>
        <Text style={styles.body}>
          Every company has a unique kiosk link for workers who do not have
          Minato platform accounts. You can copy the link or display the QR code
          to share it with the company — pin it up at the workplace for workers
          to scan with their phone.
        </Text>
      </Page>

      {/* ADMIN GUIDE continued */}
      <Page size='A4' style={styles.page}>
        <Footer section='Minato Team Guide' />

        {/* Users */}
        <Text style={styles.chapterHeading}>3.3 Users</Text>
        <Text style={styles.body}>
          Manage all Minato platform accounts from the Users section. You can
          search by name or email.
        </Text>

        <Text style={styles.subHeading}>Adding a user</Text>
        <Text style={styles.body}>
          Click "Add User" and fill in the form. The role and company fields
          determine what the user can see and do.
        </Text>
        <Bullet>
          Email is required for all roles except kiosk-only workers. For a
          worker without an email address, leave the email field blank and
          assign a line manager — the line manager will receive notifications on
          their behalf.
        </Bullet>
        <Bullet>
          If you leave email blank, the worker signs documents via the kiosk
          link only; they cannot log in to the Minato platform.
        </Bullet>

        <Text style={styles.subHeading}>Roles</Text>
        <View style={{ marginBottom: 10 }}>
          <Def label='Owner admin'>
            The Minato team. Can open any customer to help them.
          </Def>
          <Def label='Customer admin'>
            Full control of their own company, its users and files.
          </Def>
          <Def label='Customer user'>
            Reads and signs assigned documents, plus whatever their customer
            admin allows.
          </Def>
        </View>

        <Text style={styles.subHeading}>Managing accounts</Text>
        <Text style={styles.body}>
          Use the actions menu (...) on any user row to:
        </Text>
        <Bullet>
          View Details — edit display name, job role, and line manager
        </Bullet>
        <Bullet>Change Role — update the user's role</Bullet>
        <Bullet>Reset Password — send a password reset email</Bullet>
        <Bullet>
          Disable / Enable Account — signs the person out and prevents login
          without deleting the account. All completion records are preserved.
        </Bullet>
        <Bullet>Delete User — permanently removes the account</Bullet>

        {/* Completions */}
        <Text style={styles.chapterHeading}>3.4 Completions</Text>
        <Text style={styles.body}>
          The Completions section shows signing progress for a company. Access
          it from the company's overview page.
        </Text>

        <Text style={styles.subHeading}>Status at a glance</Text>
        <View style={{ marginBottom: 10 }}>
          <Def label='Complete'>All workers have signed</Def>
          <Def label='Outstanding (n)'>
            Number of workers who still need to sign
          </Def>
          <Def label='Overdue'>Past the due date with outstanding signers</Def>
        </View>

        <Text style={styles.subHeading}>Detailed records</Text>
        <Text style={styles.body}>
          Click a template row to open the detailed completion view. You can:
        </Text>
        <Bullet>
          View and download individual signed PDFs using the buttons on each row
        </Bullet>
        <Bullet>See who still needs to sign in the Outstanding section</Bullet>
        <Bullet>
          Delete individual records, or select multiple using the checkboxes and
          delete in bulk
        </Bullet>

        <Tip>
          Deleting a completion record is permanent. Download a PDF copy first
          if you need to keep a record.
        </Tip>

        {/* Settings */}
        <Text style={styles.chapterHeading}>3.5 Settings</Text>

        <Text style={styles.subHeading}>Profile permissions</Text>
        <Text style={styles.body}>
          Control which parts of their profile workers are allowed to edit:
          display name, email address, and job role can each be enabled or
          disabled independently.
        </Text>
      </Page>
    </Document>
  )
}

export async function generateUserManualPDF(): Promise<Buffer> {
  return renderToBuffer(<UserManualDocument />)
}
