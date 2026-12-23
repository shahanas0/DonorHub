import { count } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  auditLogs,
  bloodBanks,
  bloodInventory,
  bloodRequests,
  donationHistory,
  donorProfiles,
  inventoryHistory,
  notifications,
  platformSettings,
  requestStatusHistory,
  requesterProfiles,
  users,
  verifications,
} from '../db/schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureDemoDataSeeded(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }
  seedPromise = runSeed().catch((err) => {
    seedPromise = null;
    console.error('Demo seed error:', err);
  });
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existingBanks = await db.select({ total: count() }).from(bloodBanks);
  if (Number(existingBanks[0]?.total ?? 0) > 0) {
    return;
  }

  const today = new Date();
  const fmtDate = (offsetDays: number) => {
    const d = new Date(today.getTime() + offsetDays * 86400000);
    return d.toISOString().slice(0, 10);
  };

  // Seed default platform settings
  await db
    .insert(platformSettings)
    .values([
      { key: 'max_donor_search_results', value: '10' },
      { key: 'min_donation_interval_days', value: '90' },
      { key: 'inventory_low_threshold_units', value: '5' },
      { key: 'emergency_broadcast_radius_km', value: '25' },
    ])
    .onConflictDoNothing();

  // Seed demonstration donors centered across Kerala (Calicut, Kochi, Trivandrum, Thrissur, Malappuram, Kannur, Kollam, Kottayam, Palakkad)
  const demoDonors = [
    {
      uid: 'demo-donor-1',
      email: 'arjun.menon.demo@donorhub.example',
      firstName: 'Arjun',
      lastName: 'Menon',
      phone: '+919847123401',
      bloodGroup: 'O+',
      locality: 'Mavoor Road',
      city: 'Kozhikode',
      district: 'Kozhikode',
      state: 'Kerala',
      country: 'India',
      address: 'Near KSRTC Bus Stand, Mavoor Road (Demo)',
      latitude: 11.2523,
      longitude: 75.7852,
      availability: true,
      contactConsent: true,
      verificationStatus: 'VERIFIED',
      lastDonationDate: fmtDate(-125),
    },
    {
      uid: 'demo-donor-2',
      email: 'fathima.zahra.demo@donorhub.example',
      firstName: 'Fathima',
      lastName: 'Zahra',
      phone: '+919847123402',
      bloodGroup: 'O+',
      locality: 'Medical College',
      city: 'Kozhikode',
      district: 'Kozhikode',
      state: 'Kerala',
      country: 'India',
      address: 'Near Govt Medical College Campus (Demo)',
      latitude: 11.2741,
      longitude: 75.8456,
      availability: true,
      contactConsent: true,
      verificationStatus: 'VERIFIED',
      lastDonationDate: fmtDate(-140),
    },
    {
      uid: 'demo-donor-3',
      email: 'muhammad.ali.demo@donorhub.example',
      firstName: 'Muhammad',
      lastName: 'Ali',
      phone: '+919847123403',
      bloodGroup: 'O+',
      locality: 'Nadakkavu',
      city: 'Kozhikode',
      district: 'Kozhikode',
      state: 'Kerala',
      country: 'India',
      address: 'Nadakkavu Junction (Demo)',
      latitude: 11.2711,
      longitude: 75.7725,
      availability: true,
      contactConsent: false, // Contact sharing disabled - Call button hidden!
      verificationStatus: 'VERIFIED',
      lastDonationDate: fmtDate(-105),
    },
    {
      uid: 'demo-donor-4',
      email: 'divya.nair.demo@donorhub.example',
      firstName: 'Divya',
      lastName: 'Nair',
      phone: '+919847123404',
      bloodGroup: 'A+',
      locality: 'Kaloor',
      city: 'Kochi',
      district: 'Ernakulam',
      state: 'Kerala',
      country: 'India',
      address: 'Kaloor Stadium Road (Demo)',
      latitude: 9.9975,
      longitude: 76.2999,
      availability: true,
      contactConsent: true,
      verificationStatus: 'VERIFIED',
      lastDonationDate: fmtDate(-180),
    },
    {
      uid: 'demo-donor-5',
      email: 'rahul.das.demo@donorhub.example',
      firstName: 'Rahul',
      lastName: 'Das',
      phone: '+919847123405',
      bloodGroup: 'B+',
      locality: 'Edapally',
      city: 'Kochi',
      district: 'Ernakulam',
      state: 'Kerala',
      country: 'India',
      address: 'Near Lulu Mall, Edapally (Demo)',
      latitude: 10.0261,
      longitude: 76.3125,
      availability: true,
      contactConsent: true,
      verificationStatus: 'UNVERIFIED',
      lastDonationDate: fmtDate(-110),
    },
    {
      uid: 'demo-donor-6',
      email: 'sneha.mohan.demo@donorhub.example',
      firstName: 'Sneha',
      lastName: 'Mohan',
      phone: '+919847123406',
      bloodGroup: 'O-',
      locality: 'Pattom',
      city: 'Thiruvananthapuram',
      district: 'Thiruvananthapuram',
      state: 'Kerala',
      country: 'India',
      address: 'Pattom Junction (Demo)',
      latitude: 8.5135,
      longitude: 76.9426,
      availability: true,
      contactConsent: true,
      verificationStatus: 'VERIFIED',
      lastDonationDate: fmtDate(-160),
    },
    {
      uid: 'demo-donor-7',
      email: 'ashwin.kumar.demo@donorhub.example',
      firstName: 'Ashwin',
      lastName: 'Kumar',
      phone: '+919847123407',
      bloodGroup: 'AB+',
      locality: 'Kowdiar',
      city: 'Thiruvananthapuram',
      district: 'Thiruvananthapuram',
      state: 'Kerala',
      country: 'India',
      address: 'Kowdiar Avenue (Demo)',
      latitude: 8.5175,
      longitude: 76.9634,
      availability: true,
      contactConsent: true,
      verificationStatus: 'VERIFIED',
      lastDonationDate: fmtDate(-130),
    },
    {
      uid: 'demo-donor-8',
      email: 'swathi.pillai.demo@donorhub.example',
      firstName: 'Swathi',
      lastName: 'Pillai',
      phone: '+919847123408',
      bloodGroup: 'A-',
      locality: 'Round South',
      city: 'Thrissur',
      district: 'Thrissur',
      state: 'Kerala',
      country: 'India',
      address: 'Near Vadakkunnathan Temple, Round South (Demo)',
      latitude: 10.5276,
      longitude: 76.2144,
      availability: true,
      contactConsent: true,
      verificationStatus: 'VERIFIED',
      lastDonationDate: fmtDate(-195),
    },
    {
      uid: 'demo-donor-9',
      email: 'vishnu.s.demo@donorhub.example',
      firstName: 'Vishnu',
      lastName: 'S.',
      phone: '+919847123409',
      bloodGroup: 'O+',
      locality: 'Manjeri',
      city: 'Manjeri',
      district: 'Malappuram',
      state: 'Kerala',
      country: 'India',
      address: 'Town Bypass Road, Manjeri (Demo)',
      latitude: 11.1232,
      longitude: 76.1218,
      availability: true,
      contactConsent: true,
      verificationStatus: 'VERIFIED',
      lastDonationDate: fmtDate(-115),
    },
    {
      uid: 'demo-donor-10',
      email: 'ananya.varma.demo@donorhub.example',
      firstName: 'Ananya',
      lastName: 'Varma',
      phone: '+919847123410',
      bloodGroup: 'B-',
      locality: 'Thavakkara',
      city: 'Kannur',
      district: 'Kannur',
      state: 'Kerala',
      country: 'India',
      address: 'Near New Bus Stand, Thavakkara (Demo)',
      latitude: 11.8745,
      longitude: 75.3704,
      availability: true,
      contactConsent: true,
      verificationStatus: 'VERIFIED',
      lastDonationDate: fmtDate(-210),
    },
    {
      uid: 'demo-donor-11',
      email: 'abdul.basith.demo@donorhub.example',
      firstName: 'Abdul',
      lastName: 'Basith',
      phone: '+919847123411',
      bloodGroup: 'AB-',
      locality: 'Chinnakkada',
      city: 'Kollam',
      district: 'Kollam',
      state: 'Kerala',
      country: 'India',
      address: 'Chinnakkada Clock Tower (Demo)',
      latitude: 8.8911,
      longitude: 76.5937,
      availability: true,
      contactConsent: true,
      verificationStatus: 'VERIFIED',
      lastDonationDate: fmtDate(-150),
    },
    {
      uid: 'demo-donor-12',
      email: 'lakshmi.menon.demo@donorhub.example',
      firstName: 'Lakshmi',
      lastName: 'Menon',
      phone: '+919847123412',
      bloodGroup: 'O+',
      locality: 'Thirunakkara',
      city: 'Kottayam',
      district: 'Kottayam',
      state: 'Kerala',
      country: 'India',
      address: 'Thirunakkara Maidan (Demo)',
      latitude: 9.5916,
      longitude: 76.5222,
      availability: true,
      contactConsent: true,
      verificationStatus: 'VERIFIED',
      lastDonationDate: fmtDate(-145),
    },
    {
      uid: 'demo-donor-13',
      email: 'vinod.kumar.demo@donorhub.example',
      firstName: 'Vinod',
      lastName: 'Kumar',
      phone: '+919847123413',
      bloodGroup: 'A+',
      locality: 'Palakkad Town',
      city: 'Palakkad',
      district: 'Palakkad',
      state: 'Kerala',
      country: 'India',
      address: 'Near Fort Maidan (Demo)',
      latitude: 10.7867,
      longitude: 76.6548,
      availability: true,
      contactConsent: true,
      verificationStatus: 'VERIFIED',
      lastDonationDate: fmtDate(-112),
    },
  ];

  for (const d of demoDonors) {
    const [insertedUser] = await db
      .insert(users)
      .values({
        uid: d.uid,
        email: d.email,
        firstName: d.firstName,
        lastName: d.lastName,
        phone: d.phone,
        role: 'DONOR',
        isActive: true,
        isVerified: d.verificationStatus === 'VERIFIED',
        isDemo: true,
      })
      .returning();

    await db.insert(donorProfiles).values({
      userId: insertedUser.id,
      bloodGroup: d.bloodGroup,
      dateOfBirth: '1994-05-15',
      gender: '',
      country: d.country,
      state: d.state,
      district: d.district,
      city: d.city,
      locality: d.locality,
      address: d.address,
      latitude: d.latitude,
      longitude: d.longitude,
      lastDonationDate: d.lastDonationDate,
      availability: d.availability,
      contactConsent: d.contactConsent,
      verificationStatus: d.verificationStatus,
    });

    await db.insert(donationHistory).values({
      donorUserId: insertedUser.id,
      donationDate: d.lastDonationDate,
      location: `${d.locality} Regional Blood Center`,
      verificationStatus: d.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'SELF_REPORTED',
      notes: 'Demonstration sample donation record.',
    });
  }

  // Seed demonstration requester
  const [demoRequester] = await db
    .insert(users)
    .values({
      uid: 'demo-requester-1',
      email: 'emergency.desk.demo@donorhub.example',
      firstName: 'Dr. Reghu',
      lastName: 'Warrier',
      phone: '+919495123900',
      role: 'REQUESTER',
      isActive: true,
      isVerified: true,
      isDemo: true,
    })
    .returning();

  await db.insert(requesterProfiles).values({
    userId: demoRequester.id,
    organizationName: 'Kozhikode Medical College Trauma & Blood Center (Demo)',
    country: 'India',
    state: 'Kerala',
    district: 'Kozhikode',
    city: 'Kozhikode',
    locality: 'Medical College',
    address: 'Govt Medical College Campus, Kozhikode',
    latitude: 11.2741,
    longitude: 75.8456,
  });

  // Seed demonstration blood banks across Kerala
  const demoBanks = [
    {
      uid: 'demo-bank-1',
      email: 'mc.bloodbank.demo@donorhub.example',
      firstName: 'Govt Medical College',
      lastName: 'Blood Bank',
      phone: '+914952350216',
      name: 'Govt Medical College Hospital Blood Bank, Kozhikode (Demo)',
      registrationNumber: 'KL-CLT-BB-2024-001',
      country: 'India',
      state: 'Kerala',
      district: 'Kozhikode',
      city: 'Kozhikode',
      locality: 'Medical College',
      address: 'Govt Medical College Hospital, Kozhikode, Kerala',
      latitude: 11.2755,
      longitude: 75.8442,
      operatingHours: '24 Hours Emergency Blood Bank',
      verificationStatus: 'VERIFIED',
      inventory: [
        { bloodGroup: 'O+', component: 'Whole Blood', units: 35, expiryDays: 28 },
        { bloodGroup: 'O-', component: 'Packed RBC', units: 12, expiryDays: 21 },
        { bloodGroup: 'A+', component: 'Packed RBC', units: 22, expiryDays: 24 },
        { bloodGroup: 'B+', component: 'Platelets', units: 8, expiryDays: 3 },
        { bloodGroup: 'AB-', component: 'Fresh Frozen Plasma', units: 10, expiryDays: 90 },
      ],
    },
    {
      uid: 'demo-bank-2',
      email: 'general.ekm.demo@donorhub.example',
      firstName: 'General Hospital',
      lastName: 'Blood Centre',
      phone: '+914842361250',
      name: 'Ernakulam General Hospital Blood Centre, Kochi (Demo)',
      registrationNumber: 'KL-EKM-BB-2024-042',
      country: 'India',
      state: 'Kerala',
      district: 'Ernakulam',
      city: 'Kochi',
      locality: 'Ernakulam Town',
      address: 'General Hospital Road, Ernakulam, Kochi',
      latitude: 9.9816,
      longitude: 76.2799,
      operatingHours: '24 Hours Emergency Blood Bank',
      verificationStatus: 'VERIFIED',
      inventory: [
        { bloodGroup: 'A+', component: 'Whole Blood', units: 28, expiryDays: 25 },
        { bloodGroup: 'O+', component: 'Packed RBC', units: 40, expiryDays: 30 },
        { bloodGroup: 'B+', component: 'Whole Blood', units: 18, expiryDays: 14 },
        { bloodGroup: 'AB+', component: 'Platelets', units: 12, expiryDays: 4 },
      ],
    },
    {
      uid: 'demo-bank-3',
      email: 'sat.tvm.demo@donorhub.example',
      firstName: 'SAT Hospital',
      lastName: 'Blood Bank',
      phone: '+914712444230',
      name: 'SAT Hospital Blood Bank, Thiruvananthapuram (Demo)',
      registrationNumber: 'KL-TVM-BB-2024-012',
      country: 'India',
      state: 'Kerala',
      district: 'Thiruvananthapuram',
      city: 'Thiruvananthapuram',
      locality: 'Thycaud',
      address: 'Medical College Campus, Thycaud, Thiruvananthapuram',
      latitude: 8.5083,
      longitude: 76.9458,
      operatingHours: '24 Hours Emergency Blood Bank',
      verificationStatus: 'VERIFIED',
      inventory: [
        { bloodGroup: 'O+', component: 'Whole Blood', units: 30, expiryDays: 22 },
        { bloodGroup: 'O-', component: 'Packed RBC', units: 15, expiryDays: 18 },
        { bloodGroup: 'A-', component: 'Whole Blood', units: 5, expiryDays: 12 },
      ],
    },
    {
      uid: 'demo-bank-4',
      email: 'thrissur.gen.demo@donorhub.example',
      firstName: 'District Hospital',
      lastName: 'Blood Bank',
      phone: '+914872331234',
      name: 'District Hospital Blood Bank, Thrissur (Demo)',
      registrationNumber: 'KL-TSR-BB-2025-089',
      country: 'India',
      state: 'Kerala',
      district: 'Thrissur',
      city: 'Thrissur',
      locality: 'Round West',
      address: 'District Hospital Road, Thrissur, Kerala',
      latitude: 10.5278,
      longitude: 76.2112,
      operatingHours: '08:00–20:00 Daily',
      verificationStatus: 'VERIFIED',
      inventory: [
        { bloodGroup: 'B+', component: 'Whole Blood', units: 25, expiryDays: 20 },
        { bloodGroup: 'A+', component: 'Packed RBC', units: 18, expiryDays: 26 },
      ],
    },
  ];

  for (const bank of demoBanks) {
    const [bankUser] = await db
      .insert(users)
      .values({
        uid: bank.uid,
        email: bank.email,
        firstName: bank.firstName,
        lastName: bank.lastName,
        phone: bank.phone,
        role: 'BLOOD_BANK',
        isActive: true,
        isVerified: bank.verificationStatus === 'VERIFIED',
        isDemo: true,
      })
      .returning();

    const [insertedBank] = await db
      .insert(bloodBanks)
      .values({
        userId: bankUser.id,
        name: bank.name,
        registrationNumber: bank.registrationNumber,
        email: bank.email,
        phone: bank.phone,
        country: bank.country,
        state: bank.state,
        district: bank.district,
        city: bank.city,
        locality: bank.locality,
        address: bank.address,
        latitude: bank.latitude,
        longitude: bank.longitude,
        operatingHours: bank.operatingHours,
        verificationStatus: bank.verificationStatus,
        isDemo: true,
      })
      .returning();

    await db.insert(verifications).values({
      userId: bankUser.id,
      bloodBankId: insertedBank.id,
      documentType: 'National Blood Service License',
      documentRef: bank.registrationNumber,
      documentNotes: 'Accreditation certificate submitted during registration.',
      status: bank.verificationStatus === 'VERIFIED' ? 'APPROVED' : 'PENDING',
      remarks: 'Verified against national registry.',
    });

    for (const item of bank.inventory) {
      const expiryDate = fmtDate(item.expiryDays);
      const status = item.expiryDays < 0 ? 'EXPIRED' : item.units <= 5 ? 'LOW' : 'AVAILABLE';
      const [inv] = await db
        .insert(bloodInventory)
        .values({
          bloodBankId: insertedBank.id,
          bloodGroup: item.bloodGroup,
          component: item.component,
          units: item.units,
          collectionDate: fmtDate(-5),
          expiryDate,
          status,
        })
        .returning();

      await db.insert(inventoryHistory).values({
        inventoryId: inv.id,
        bloodBankId: insertedBank.id,
        bloodGroup: item.bloodGroup,
        component: item.component,
        deltaUnits: item.units,
        resultingUnits: item.units,
        reason: 'Initial reported inventory batch',
        performedByUserId: bankUser.id,
      });
    }
  }

  // Seed demonstration emergency blood requests across Kerala
  const demoReqs = [
    {
      bloodGroup: 'O+',
      component: 'Packed RBC',
      requiredUnits: 3,
      hospitalOrLocationName: 'Kozhikode Medical College Trauma Unit (Demo)',
      address: 'Govt Medical College Campus, Kozhikode',
      district: 'Kozhikode',
      city: 'Kozhikode',
      latitude: 11.2741,
      longitude: 75.8456,
      requiredDatetime: new Date(today.getTime() + 4 * 3600000).toISOString().slice(0, 16),
      urgency: 'CRITICAL',
      contactNumber: '+914952350216',
      notes: 'Urgent emergency surgery standby.',
      status: 'SEARCHING',
    },
    {
      bloodGroup: 'O-',
      component: 'Whole Blood',
      requiredUnits: 2,
      hospitalOrLocationName: 'Ernakulam General Hospital Emergency (Demo)',
      address: 'General Hospital Road, Ernakulam, Kochi',
      district: 'Ernakulam',
      city: 'Kochi',
      latitude: 9.9816,
      longitude: 76.2799,
      requiredDatetime: new Date(today.getTime() + 8 * 3600000).toISOString().slice(0, 16),
      urgency: 'HIGH',
      contactNumber: '+914842361250',
      notes: 'Accident trauma care unit requirement.',
      status: 'DONOR_CONTACTED',
    },
    {
      bloodGroup: 'A+',
      component: 'Platelets',
      requiredUnits: 2,
      hospitalOrLocationName: 'SAT Hospital Thiruvananthapuram (Demo)',
      address: 'Thycaud, Thiruvananthapuram',
      district: 'Thiruvananthapuram',
      city: 'Thiruvananthapuram',
      latitude: 8.5083,
      longitude: 76.9458,
      requiredDatetime: new Date(today.getTime() - 12 * 3600000).toISOString().slice(0, 16),
      urgency: 'MODERATE',
      contactNumber: '+914712444230',
      notes: 'Pediatric care unit requirement.',
      status: 'FULFILLED',
    },
  ];

  for (const r of demoReqs) {
    const [reqRow] = await db
      .insert(bloodRequests)
      .values({
        requesterUserId: demoRequester.id,
        bloodGroup: r.bloodGroup,
        component: r.component,
        requiredUnits: r.requiredUnits,
        patientName: '',
        hospitalOrLocationName: r.hospitalOrLocationName,
        address: r.address,
        district: r.district,
        city: r.city,
        latitude: r.latitude,
        longitude: r.longitude,
        requiredDatetime: r.requiredDatetime,
        urgency: r.urgency,
        contactNumber: r.contactNumber,
        notes: r.notes,
        status: r.status,
        isDemo: true,
      })
      .returning();

    await db.insert(requestStatusHistory).values({
      requestId: reqRow.id,
      fromStatus: 'PENDING',
      toStatus: r.status,
      changedByUserId: demoRequester.id,
      note: 'Demonstration request initialized',
    });
  }

  await db.insert(notifications).values({
    userId: demoRequester.id,
    title: 'Kerala-wide Demonstration Network Active',
    message: 'Sample donors, blood banks, and requests across Kerala districts are loaded for testing.',
    notificationType: 'SYSTEM',
    relatedObject: 'platform',
  });

  await db.insert(auditLogs).values({
    actorEmail: 'system@donorhub',
    action: 'SEED_DEMO_DATASET',
    targetType: 'PLATFORM',
    targetId: 'demo-init',
    details: 'Initialized Kerala-wide demonstration dataset for DonorHub preview.',
  });
}
