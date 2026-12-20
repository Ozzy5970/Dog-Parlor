import {ShieldCheck} from 'lucide-react'
import {tour} from '../diary/mode'
import {demo} from '../diary/runtime'

// Public notice settings only. Never put credentials or private contact details here.
const business = import.meta.env.VITE_PRIVACY_RESPONSIBLE_PARTY?.trim()
const address = import.meta.env.VITE_PRIVACY_ADDRESS?.trim()
const email = import.meta.env.VITE_PRIVACY_EMAIL?.trim()
const phone = import.meta.env.VITE_PRIVACY_PHONE?.trim()
const transfers = import.meta.env.VITE_PRIVACY_TRANSFERS?.trim()
const retention = import.meta.env.VITE_PRIVACY_RETENTION?.trim()
const draft = demo || !(business && address && (email || phone) && transfers && retention)

// The private review is hosted as a single static file without server rewrites.
export const privacyHref=demo&&!tour?'/?privacy=1':'/privacy'
export function PrivacyLink({label='Privacy notice'}:{label?:string}){
 return <a className="privacyLink" href={privacyHref} target="_blank" rel="noopener noreferrer">
  <ShieldCheck size={16} aria-hidden="true"/>{label}
 </a>
}

export function PrivacyNotice(){
 return <article className="privacyNotice">
  <div className="privacyTag">Groomers Dog Parlour · 14 December 2026</div>
  {draft&&<p className="proof"><strong>Draft for owner review.</strong> {demo?'Use fictional details only. This preview keeps sample visits, receipts and codes in this browser. Anyone with access to this browser profile may see them. It does not send requests to the parlour or contact customers. The notice below describes the proposed live service.':'The parlour is confirming the details marked below.'}</p>}
  <h3>Who looks after your information?</h3>
  <address>
   <b>{business||'Groomers Dog Parlour (legal name to confirm)'}</b>
   <span>{address||'Plumstead, Cape Town, South Africa · street address to confirm'}</span>
   {email&&<a href={'mailto:'+email}>{email}</a>}
   {phone&&<a href={'tel:'+phone.replace(/[^0-9+]/g,'')}>{phone}</a>}
   {!email&&!phone&&<span>Ask for the owner at reception. Privacy contact details to be confirmed.</span>}
  </address>
  <h3>Booking a visit</h3>
  <p>We ask for your name, mobile number, appointment preferences and your dog’s name, breed, size, grooming and handling needs. We need these details to arrange and safely provide the service. Without them we may need to speak to you before we can book. Email, extra instructions and a call about the cut are optional. We need a collection or delivery address only if you request transport.</p>
  <p>We get details from you, someone booking for you, previous visits and staff observations. Please only give contact details you are authorised to share. Include allergies or medical information about the dog only. Do not enter personal health details, identity numbers or card numbers.</p>
  <h3>How we use your records</h3>
  <p>We use your information to respond to your request, agree a price, arrange transport, provide grooming and let you know when your dog is ready. Staff review online requests. We keep visit notes to help with future grooms and resolve questions. Service messages do not sign you up for advertising.</p>
  <p>We record services, prices, payment amounts and methods, refunds and changes for receipts, dispute resolution and accounting. The diary does not take card details. We rely on arrangements with you, legitimate interests in safe care and record accuracy, and applicable legal duties such as tax record keeping under the Tax Administration Act.</p>
  <h3>For staff</h3>
  <p>We record staff names, identifiers, sign-ins, work times, corrections and reasons, approvals, expenses and receipt images. These support attendance, security and reconciliation. Where applicable, section 31 of the Basic Conditions of Employment Act requires time records. A personal staff code is required for clocking and approvals. Tell the owner if you cannot use it or a record is wrong. Never share your code.</p>
  <p>The registered tablet keeps a signing key in its browser. We store its public key and a record of registration and removal. Owner access uses a password and authenticator. The tablet locks when idle.</p>
  <p>Quick status taps identify the tablet and staff on duty. They do not establish who tapped the button. Management can review staff and financial records. Working staff can see customer and visit information needed to run the diary.</p>
  <h3>Who receives information?</h3>
  <p>We may share relevant details with drivers for transport, our bookkeeper, our hosting and database providers, and authorities where required by law. Website and security providers may process your IP address, browser information and access logs. The staff tablet uses browser storage for its session and to flag interrupted saves.</p>
  <p>We use <a href="https://developers.cloudflare.com/turnstile/reference/turnstile-privacy-addendum/" target="_blank" rel="noreferrer">Cloudflare Turnstile</a> to check online requests for abuse. Opening a WhatsApp draft passes the number and draft text to WhatsApp. Ask us to phone instead if you prefer. <a href="https://www.whatsapp.com/legal/privacy-policy" target="_blank" rel="noreferrer">WhatsApp privacy policy</a></p>
  <h3>Storage and retention</h3>
  <p>{transfers||'The planned Supabase database is in Ireland. Cloudflare, hosting providers and WhatsApp may also process data outside South Africa. The destinations, protection provided and legal arrangements for these transfers still need confirmation.'}</p>
  <p>{retention||'We intend to retain booking and grooming records only while needed for service and disputes. Financial and employment records may need to be kept longer by law. The owner must confirm review periods and how old records, exports and backups will be deleted or de-identified.'}</p>
  <h3>Your choices and rights</h3>
  <p>Contact the owner using the details above to ask what we hold, request a copy, correct a mistake, request deletion where allowed or object to processing on legally recognised grounds. You may withdraw consent where we rely on it. We may need to verify your identity. Some records must be retained by law.</p>
  <p>You can also complain to the <a href="https://inforegulator.org.za/contact-us/" target="_blank" rel="noreferrer">Information Regulator of South Africa</a> at <a href="mailto:POPIAComplaints@inforegulator.org.za">POPIAComplaints@inforegulator.org.za</a> or call <a href="tel:+27100235200">010 023 5200</a>.</p>
 </article>
}

export default function Privacy(){
 return <div className="gp"><main className="privacyPage">
  <a className="btn" href="/">{demo?'Back to diary':'Back to Groomers'}</a>
  <h1>Privacy notice</h1>
  <div className="paper">{!demo&&draft?<article className="privacyNotice">
   <h3>Browsing the grooming menu</h3>
   <p>Choose a size and cut without giving us your name, address or contact details. Online appointment requests are paused. Our website and Supabase receive technical information such as your IP address and browser details to serve and protect these pages.</p>
   <h3>Visits arranged with reception</h3>
   <p>Groomers Dog Parlour uses contact details, your dog’s grooming and care notes, and visit and payment records to arrange appointments and provide the service. Give us a home address only if we need it for transport. Please share only the information we need to care for your dog.</p>
   <p>Our diary uses Supabase in Ireland. Authorised team members use the records for their work. We keep records for service, dispute resolution and required record keeping. Ask reception for the owner to discuss access, corrections, objections or deletion. You can also contact the <a href="https://inforegulator.org.za/contact-us/">Information Regulator of South Africa</a>.</p>
  </article>:<PrivacyNotice/>}</div>
 </main></div>
}
