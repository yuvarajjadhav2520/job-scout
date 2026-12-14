// The curated list of public job boards this agent reads.
//
// Every entry was checked on 14 December 2026 by calling the public job-board
// API of the company's hiring system (Greenhouse, Lever or Ashby). These APIs
// are published for programmatic use and need no key. Each one returned open
// roles in India on that day. Counts are in TESTED.md.
//
// To add a company: find its careers page. If the address looks like
//   boards.greenhouse.io/<slug>   or  job-boards.greenhouse.io/<slug>
//   jobs.lever.co/<slug>
//   jobs.ashbyhq.com/<slug>
// add the slug to the matching list below.
//
// This agent never reads LinkedIn, Internshala, Naukri or any site that
// forbids automated reading.

/** [slug, display name] */
export const GREENHOUSE = [
  ['stripe', 'Stripe'], ['databricks', 'Databricks'], ['rubrik', 'Rubrik'], ['inmobi', 'InMobi'],
  ['groww', 'Groww'], ['razorpaysoftwareprivatelimited', 'Razorpay'], ['towerresearchcapital', 'Tower Research Capital'],
  ['point72', 'Point72'], ['celonis', 'Celonis'], ['gleanwork', 'Glean'], ['okta', 'Okta'], ['mongodb', 'MongoDB'],
  ['zscaler', 'Zscaler'], ['purestorage', 'Pure Storage'], ['coupang', 'Coupang'], ['zenoti', 'Zenoti'],
  ['pubmatic', 'PubMatic'], ['fivetran', 'Fivetran'], ['addepar1', 'Addepar'], ['arcesiumllc', 'Arcesium'],
  ['roblox', 'Roblox'], ['gitlab', 'GitLab'], ['netskope', 'Netskope'], ['imc', 'IMC Trading'],
  ['zoominfo', 'ZoomInfo'], ['toast', 'Toast'], ['bitwarden', 'Bitwarden'], ['glance', 'Glance'],
  ['elastic', 'Elastic'], ['agoda', 'Agoda'], ['commvault', 'Commvault'], ['twilio', 'Twilio'], ['aqr', 'AQR'],
  ['harnessinc', 'Harness'], ['sumologic', 'Sumo Logic'], ['airbnb', 'Airbnb'], ['newrelic', 'New Relic'],
  ['wizinc', 'Wiz'], ['yext', 'Yext'], ['worldquant', 'WorldQuant'], ['coinbase', 'Coinbase'], ['datadog', 'Datadog'],
  ['singlestore', 'SingleStore'], ['togetherai', 'Together AI'], ['druva', 'Druva'], ['samsara', 'Samsara'],
  ['turing', 'Turing'], ['yugabyte', 'Yugabyte'], ['mixpanel', 'Mixpanel'], ['observeai', 'Observe.AI'],
  ['flexport', 'Flexport'], ['starburst', 'Starburst'], ['figma', 'Figma'], ['jumptrading', 'Jump Trading'],
  ['launchdarkly', 'LaunchDarkly'],
];

export const LEVER = [
  ['paytm', 'Paytm'], ['meesho', 'Meesho'], ['hevodata', 'Hevo Data'], ['zeta', 'Zeta'], ['fampay', 'FamPay'],
  ['mindtickle', 'Mindtickle'], ['nium', 'Nium'], ['cred', 'CRED'], ['pocketfm', 'Pocket FM'], ['coupa', 'Coupa'],
  ['outreach', 'Outreach'],
];

export const ASHBY = [
  ['sarvam', 'Sarvam AI'], ['composio', 'Composio'], ['bureau', 'Bureau'], ['lyzr', 'Lyzr'], ['plane', 'Plane'],
  ['ema', 'Ema'], ['bolna', 'Bolna'], ['spotdraft', 'SpotDraft'], ['atlan', 'Atlan'], ['anyscale', 'Anyscale'],
  ['smallest', 'Smallest AI'], ['zapier', 'Zapier'], ['sardine', 'Sardine'], ['novo', 'Novo'],
];
