import type { Language, PaymentMethod, PaymentStatus } from './types';

export interface Translations {
  appTagline: string;
  nav: {
    dashboard: string;
    createInvoice: string;
    customers: string;
    materials: string;
    invoices: string;
    payments: string;
    outstanding: string;
    reports: string;
    settings: string;
  };
  common: {
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    view: string;
    search: string;
    print: string;
    downloadPdf: string;
    downloadExcel: string;
    shareWhatsApp: string;
    add: string;
    close: string;
    confirm: string;
    loading: string;
    all: string;
    active: string;
    inactive: string;
    actions: string;
    date: string;
    notes: string;
    status: string;
    amount: string;
    balance: string;
    paid: string;
    total: string;
    signInGoogle: string;
    signOut: string;
    signedOutNotice: string;
    installApp: string;
    offlineMode: string;
    noData: string;
    reset: string;
    filter: string;
    back: string;
    optional: string;
  };
  dashboard: {
    title: string;
    totalInvoices: string;
    totalSales: string;
    totalPaid: string;
    totalPending: string;
    recentInvoices: string;
    recentCustomers: string;
    createNewInvoice: string;
    viewAll: string;
    noInvoicesYet: string;
    noCustomersYet: string;
    createFirstInvoice: string;
    addFirstCustomer: string;
  };
  invoiceForm: {
    title: string;
    editTitle: string;
    customerDetails: string;
    existingCustomer: string;
    newCustomer: string;
    selectCustomer: string;
    customerName: string;
    mobileNumber: string;
    address: string;
    villageOrCity: string;
    gstin: string;
    invoiceDetails: string;
    invoiceNumber: string;
    invoiceDate: string;
    deliveryDate: string;
    deliveryLocation: string;
    vehicleNumber: string;
    description: string;
    materialDetails: string;
    addRow: string;
    materialName: string;
    selectMaterial: string;
    customMaterial: string;
    quantity: string;
    unit: string;
    rate: string;
    lineTotal: string;
    subtotal: string;
    discount: string;
    additionalCharges: string;
    transportCharges: string;
    taxPercent: string;
    taxAmount: string;
    grandTotal: string;
    amountPaid: string;
    balanceDue: string;
    previewPdf: string;
    saveInvoice: string;
    updateInvoice: string;
    saveAndShare: string;
    duplicateError: string;
  };
  customers: {
    title: string;
    addCustomer: string;
    editCustomer: string;
    searchPlaceholder: string;
    totalPurchases: string;
    outstandingAmount: string;
    paymentHistory: string;
    associatedInvoices: string;
    deleteConfirm: string;
    invoiceCount: string;
  };
  materials: {
    title: string;
    addMaterial: string;
    editMaterial: string;
    materialNameEn: string;
    materialNameGu: string;
    defaultUnit: string;
    defaultRate: string;
    loadDefaults: string;
    deleteConfirm: string;
    toggleActive: string;
  };
  invoices: {
    title: string;
    searchPlaceholder: string;
    fromDate: string;
    toDate: string;
    allCustomers: string;
    allStatuses: string;
    cancelInvoice: string;
    cancelReasonPrompt: string;
    cancelledLabel: string;
    recordPayment: string;
  };
  payments: {
    title: string;
    recordPayment: string;
    paymentAmount: string;
    paymentDate: string;
    paymentMethod: string;
    selectInvoice: string;
    outstandingInvoices: string;
    methods: Record<PaymentMethod, string>;
    statuses: Record<PaymentStatus, string>;
  };
  reports: {
    title: string;
    daily: string;
    weekly: string;
    monthly: string;
    yearly: string;
    customerWise: string;
    materialWise: string;
    pendingPayments: string;
    paidInvoices: string;
    exportPdf: string;
    exportExcel: string;
    invoiceCount: string;
    totalQty: string;
    salesAmount: string;
  };
  settings: {
    title: string;
    businessProfile: string;
    businessName: string;
    headerMantra: string;
    businessSubtitle: string;
    tagline: string;
    contactNumber: string;
    businessAddress: string;
    gstin: string;
    signatureText: string;
    uploadLogoLeft: string;
    uploadLogoRight: string;
    uploadSignature: string;
    resetTemplateLogos: string;
    invoiceConfiguration: string;
    invoicePrefix: string;
    nextInvoiceNumber: string;
    defaultLanguage: string;
    defaultPaymentTerms: string;
    defaultTaxPercent: string;
    saveSettings: string;
    savedMessage: string;
    backupRestore: string;
    downloadBackup: string;
    restoreBackup: string;
    restoreNote: string;
  };
  whatsapp: {
    modalTitle: string;
    step1Hint: string;
    messagePreview: string;
    shareNativePdf: string;
    openWhatsAppChat: string;
    downloadPdfFirst: string;
    honestNote: string;
    nativeUnavailable: string;
  };
  template: {
    to: string;
    issueDate: string;
    invoice: string;
    descriptions: string;
    price: string;
    qty: string;
    total: string;
    thankYou: string;
    mobileNo: string;
    signature: string;
  };
}

export const translations: Record<Language, Translations> = {
  en: {
    appTagline: 'Building Material Supply',
    nav: {
      dashboard: 'Dashboard',
      createInvoice: 'Create New Invoice',
      customers: 'Customers',
      materials: 'Materials',
      invoices: 'All Invoices',
      payments: 'Payments',
      outstanding: 'Outstanding Balances',
      reports: 'Reports',
      settings: 'Settings',
    },
    common: {
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      view: 'View',
      search: 'Search',
      print: 'Print',
      downloadPdf: 'Download PDF',
      downloadExcel: 'Download Excel',
      shareWhatsApp: 'Share Invoice',
      add: 'Add',
      close: 'Close',
      confirm: 'Confirm',
      loading: 'Loading...',
      all: 'All',
      active: 'Active',
      inactive: 'Inactive',
      actions: 'Actions',
      date: 'Date',
      notes: 'Notes',
      status: 'Status',
      amount: 'Amount',
      balance: 'Balance',
      paid: 'Paid',
      total: 'Total',
      signInGoogle: 'Sign in with Google',
      signOut: 'Sign Out',
      signedOutNotice: 'Sign in with Google to save and sync your customers, materials, invoices, and payments in Firebase.',
      installApp: 'Install App',
      offlineMode: 'Offline — showing cached data',
      noData: 'No records found',
      reset: 'Reset',
      filter: 'Filter',
      back: 'Back',
      optional: 'Optional',
    },
    dashboard: {
      title: 'Dashboard',
      totalInvoices: 'Total Invoices',
      totalSales: 'Total Sales',
      totalPaid: 'Total Paid Amount',
      totalPending: 'Total Pending Amount',
      recentInvoices: 'Recent Invoices',
      recentCustomers: 'Recent Customers',
      createNewInvoice: 'Create New Invoice',
      viewAll: 'View All',
      noInvoicesYet: 'No invoices created yet.',
      noCustomersYet: 'No customers added yet.',
      createFirstInvoice: 'Create First Invoice',
      addFirstCustomer: 'Add First Customer',
    },
    invoiceForm: {
      title: 'Create New Invoice',
      editTitle: 'Edit Invoice',
      customerDetails: 'Customer Details',
      existingCustomer: 'Existing Customer',
      newCustomer: 'New Customer',
      selectCustomer: 'Select a customer',
      customerName: 'Customer Name',
      mobileNumber: 'Mobile Number',
      address: 'Address',
      villageOrCity: 'Village or City',
      gstin: 'GSTIN',
      invoiceDetails: 'Invoice Details',
      invoiceNumber: 'Invoice Number',
      invoiceDate: 'Invoice Date',
      deliveryDate: 'Delivery Date',
      deliveryLocation: 'Delivery Location',
      vehicleNumber: 'Tractor / Vehicle No.',
      description: 'Description',
      materialDetails: 'Material Details',
      addRow: 'Add Material Row',
      materialName: 'Material Name',
      selectMaterial: 'Select material',
      customMaterial: 'Custom material',
      quantity: 'Quantity',
      unit: 'Unit',
      rate: 'Rate',
      lineTotal: 'Total Amount',
      subtotal: 'Subtotal',
      discount: 'Discount',
      additionalCharges: 'Additional Charges',
      transportCharges: 'Transportation Charges',
      taxPercent: 'Tax (%)',
      taxAmount: 'Tax Amount',
      grandTotal: 'Grand Total',
      amountPaid: 'Amount Paid',
      balanceDue: 'Balance Due',
      previewPdf: 'Preview PDF',
      saveInvoice: 'Save Invoice',
      updateInvoice: 'Update Invoice',
      saveAndShare: 'Save & Share PDF',
      duplicateError: 'This invoice number already exists. Please choose another number.',
    },
    customers: {
      title: 'Customers',
      addCustomer: 'Add New Customer',
      editCustomer: 'Edit Customer',
      searchPlaceholder: 'Search by name, mobile, or village...',
      totalPurchases: 'Total Purchases',
      outstandingAmount: 'Outstanding Amount',
      paymentHistory: 'Payment History',
      associatedInvoices: 'Associated Invoices',
      deleteConfirm: 'Delete this customer? Existing invoices will remain in financial history.',
      invoiceCount: 'Invoices',
    },
    materials: {
      title: 'Materials',
      addMaterial: 'Add New Material',
      editMaterial: 'Edit Material',
      materialNameEn: 'Material Name (English)',
      materialNameGu: 'Material Name (Gujarati)',
      defaultUnit: 'Default Unit',
      defaultRate: 'Default Rate (₹)',
      loadDefaults: 'Load Standard Materials',
      deleteConfirm: 'Delete this material from catalog?',
      toggleActive: 'Toggle Status',
    },
    invoices: {
      title: 'All Invoices',
      searchPlaceholder: 'Search invoice no., customer, or vehicle...',
      fromDate: 'From Date',
      toDate: 'To Date',
      allCustomers: 'All Customers',
      allStatuses: 'All Statuses',
      cancelInvoice: 'Cancel Invoice',
      cancelReasonPrompt: 'Reason for cancelling this invoice (retained in financial history):',
      cancelledLabel: 'Cancelled',
      recordPayment: 'Record Payment',
    },
    payments: {
      title: 'Payments',
      recordPayment: 'Record Payment',
      paymentAmount: 'Payment Amount (₹)',
      paymentDate: 'Payment Date',
      paymentMethod: 'Payment Method',
      selectInvoice: 'Select Invoice',
      outstandingInvoices: 'Outstanding Balances',
      methods: {
        cash: 'Cash',
        upi: 'UPI',
        bank_transfer: 'Bank Transfer',
        other: 'Other',
      },
      statuses: {
        paid: 'Paid',
        partially_paid: 'Partially Paid',
        unpaid: 'Unpaid',
        cancelled: 'Cancelled',
      },
    },
    reports: {
      title: 'Reports',
      daily: 'Daily Sales',
      weekly: 'Weekly Sales',
      monthly: 'Monthly Sales',
      yearly: 'Yearly Sales',
      customerWise: 'Customer-wise Sales',
      materialWise: 'Material-wise Sales',
      pendingPayments: 'Pending Payments',
      paidInvoices: 'Paid Invoices',
      exportPdf: 'Export PDF',
      exportExcel: 'Export Excel',
      invoiceCount: 'Invoices',
      totalQty: 'Total Qty',
      salesAmount: 'Sales Amount',
    },
    settings: {
      title: 'Settings',
      businessProfile: 'Business Profile',
      businessName: 'Business Name',
      headerMantra: 'Header Mantra',
      businessSubtitle: 'Business Subtitle',
      tagline: 'Services Tagline',
      contactNumber: 'Contact Number',
      businessAddress: 'Business Address',
      gstin: 'GSTIN',
      signatureText: 'Signature Text',
      uploadLogoLeft: 'Upload Left Logo',
      uploadLogoRight: 'Upload Right Emblem',
      uploadSignature: 'Upload Signature Image',
      resetTemplateLogos: 'Restore Original Template Logos',
      invoiceConfiguration: 'Invoice Configuration',
      invoicePrefix: 'Invoice Prefix',
      nextInvoiceNumber: 'Next Invoice Number',
      defaultLanguage: 'Default Language',
      defaultPaymentTerms: 'Default Payment Terms',
      defaultTaxPercent: 'Default Tax (%)',
      saveSettings: 'Save Settings',
      savedMessage: 'Settings saved successfully.',
      backupRestore: 'Backup & Restore',
      downloadBackup: 'Download JSON Backup',
      restoreBackup: 'Restore from Backup',
      restoreNote: 'Export a complete backup of your customers, materials, invoices, and payments.',
    },
    whatsapp: {
      modalTitle: 'Share Invoice on WhatsApp',
      step1Hint: 'Your final A4 PDF has been prepared using your original invoice template.',
      messagePreview: 'WhatsApp Message',
      shareNativePdf: 'Share PDF via Device Share Sheet',
      openWhatsAppChat: 'Open WhatsApp Chat',
      downloadPdfFirst: 'Download PDF to Attach',
      honestNote: 'Personal WhatsApp does not allow web apps to attach files silently. On Android/mobile, use "Share PDF via Device Share Sheet" to pick WhatsApp with the PDF attached. On desktop, download the PDF first and attach it manually inside the opened WhatsApp chat.',
      nativeUnavailable: 'Direct PDF sharing is not supported in this browser. Download the PDF below, then open WhatsApp and attach it manually.',
    },
    template: {
      to: 'TO:',
      issueDate: 'Issue Date:',
      invoice: 'INVOICE',
      descriptions: 'Description',
      price: 'Price',
      qty: 'Qty',
      total: 'Total',
      thankYou: 'Thank you for visiting!',
      mobileNo: 'Mobile No:',
      signature: 'Signature:',
    },
  },
  gu: {
    appTagline: 'બિલ્ડિંગ મટિરિયલ સપ્લાય',
    nav: {
      dashboard: 'ડેશબોર્ડ',
      createInvoice: 'નવું બિલ બનાવો',
      customers: 'ગ્રાહકો',
      materials: 'મટિરિયલ્સ',
      invoices: 'બધા બિલ',
      payments: 'ચૂકવણી',
      outstanding: 'બાકી રકમ',
      reports: 'રિપોર્ટ્સ',
      settings: 'સેટિંગ્સ',
    },
    common: {
      save: 'સેવ કરો',
      cancel: 'રદ કરો',
      delete: 'ડિલીટ કરો',
      edit: 'ફેરફાર',
      view: 'જુઓ',
      search: 'શોધો',
      print: 'પ્રિન્ટ',
      downloadPdf: 'PDF ડાઉનલોડ',
      downloadExcel: 'Excel ડાઉનલોડ',
      shareWhatsApp: 'બિલ શેર કરો',
      add: 'ઉમેરો',
      close: 'બંધ કરો',
      confirm: 'પુષ્ટિ કરો',
      loading: 'લોડ થઈ રહ્યું છે...',
      all: 'બધા',
      active: 'સક્રિય',
      inactive: 'નિષ્ક્રિય',
      actions: 'ક્રિયાઓ',
      date: 'તારીખ',
      notes: 'નોંધ',
      status: 'સ્થિતિ',
      amount: 'રકમ',
      balance: 'બાકી',
      paid: 'ચૂકવેલ',
      total: 'કુલ',
      signInGoogle: 'Google થી સાઇન ઇન કરો',
      signOut: 'સાઇન આઉટ',
      signedOutNotice: 'ગ્રાહકો, મટિરિયલ્સ, બિલ અને ચૂકવણી Firebase માં સાચવવા માટે Google થી સાઇન ઇન કરો.',
      installApp: 'એપ ઇન્સ્ટોલ કરો',
      offlineMode: 'ઓફલાઇન — કેશ ડેટા બતાવવામાં આવે છે',
      noData: 'કોઈ રેકોર્ડ મળ્યો નથી',
      reset: 'રીસેટ',
      filter: 'ફિલ્ટર',
      back: 'પાછા જાઓ',
      optional: 'વૈકલ્પિક',
    },
    dashboard: {
      title: 'ડેશબોર્ડ',
      totalInvoices: 'કુલ બિલ',
      totalSales: 'કુલ વેચાણ',
      totalPaid: 'કુલ મળેલ રકમ',
      totalPending: 'કુલ બાકી રકમ',
      recentInvoices: 'તાજેતરના બિલ',
      recentCustomers: 'તાજેતરના ગ્રાહકો',
      createNewInvoice: 'નવું બિલ બનાવો',
      viewAll: 'બધા જુઓ',
      noInvoicesYet: 'હજી સુધી કોઈ બિલ બનાવેલ નથી.',
      noCustomersYet: 'હજી સુધી કોઈ ગ્રાહક ઉમેરેલ નથી.',
      createFirstInvoice: 'પ્રથમ બિલ બનાવો',
      addFirstCustomer: 'પ્રથમ ગ્રાહક ઉમેરો',
    },
    invoiceForm: {
      title: 'નવું બિલ બનાવો',
      editTitle: 'બિલ સુધારો',
      customerDetails: 'ગ્રાહકની વિગતો',
      existingCustomer: 'હાલના ગ્રાહક',
      newCustomer: 'નવા ગ્રાહક',
      selectCustomer: 'ગ્રાહક પસંદ કરો',
      customerName: 'ગ્રાહકનું નામ',
      mobileNumber: 'મોબાઇલ નંબર',
      address: 'સરનામું',
      villageOrCity: 'ગામ અથવા શહેર',
      gstin: 'GSTIN',
      invoiceDetails: 'બિલની વિગતો',
      invoiceNumber: 'બિલ નંબર',
      invoiceDate: 'બિલ તારીખ',
      deliveryDate: 'ડિલિવરી તારીખ',
      deliveryLocation: 'ડિલિવરી સ્થળ',
      vehicleNumber: 'ટ્રેક્ટર / વાહન નં.',
      description: 'વિગત',
      materialDetails: 'મટિરિયલની વિગતો',
      addRow: 'નવું મટિરિયલ ઉમેરો',
      materialName: 'મટિરિયલનું નામ',
      selectMaterial: 'મટિરિયલ પસંદ કરો',
      customMaterial: 'અન્ય મટિરિયલ',
      quantity: 'જથ્થો',
      unit: 'એકમ',
      rate: 'ભાવ',
      lineTotal: 'કુલ રકમ',
      subtotal: 'સબટોટલ',
      discount: 'ડિસ્કાઉન્ટ',
      additionalCharges: 'વધારાનો ચાર્જ',
      transportCharges: 'ભાડું / ટ્રાન્સપોર્ટ ચાર્જ',
      taxPercent: 'ટેક્સ (%)',
      taxAmount: 'ટેક્સ રકમ',
      grandTotal: 'કુલ બિલ રકમ',
      amountPaid: 'ચૂકવેલ રકમ',
      balanceDue: 'બાકી રકમ',
      previewPdf: 'PDF પ્રિવ્યૂ',
      saveInvoice: 'બિલ સેવ કરો',
      updateInvoice: 'બિલ અપડેટ કરો',
      saveAndShare: 'સેવ અને PDF શેર કરો',
      duplicateError: 'આ બિલ નંબર પહેલેથી અસ્તિત્વમાં છે. કૃપા કરીને બીજો નંબર પસંદ કરો.',
    },
    customers: {
      title: 'ગ્રાહકો',
      addCustomer: 'નવો ગ્રાહક ઉમેરો',
      editCustomer: 'ગ્રાહક સુધારો',
      searchPlaceholder: 'નામ, મોબાઇલ અથવા ગામથી શોધો...',
      totalPurchases: 'કુલ ખરીદી',
      outstandingAmount: 'બાકી રકમ',
      paymentHistory: 'ચૂકવણીનો ઇતિહાસ',
      associatedInvoices: 'ગ્રાહકના બિલ',
      deleteConfirm: 'આ ગ્રાહકને ડિલીટ કરવો છે? જૂના બિલ ઇતિહાસમાં સુરક્ષિત રહેશે.',
      invoiceCount: 'બિલ',
    },
    materials: {
      title: 'મટિરિયલ્સ',
      addMaterial: 'નવું મટિરિયલ ઉમેરો',
      editMaterial: 'મટિરિયલ સુધારો',
      materialNameEn: 'મટિરિયલનું નામ (English)',
      materialNameGu: 'મટિરિયલનું નામ (ગુજરાતી)',
      defaultUnit: 'ડિફોલ્ટ એકમ',
      defaultRate: 'ડિફોલ્ટ ભાવ (₹)',
      loadDefaults: 'સ્ટાન્ડર્ડ મટિરિયલ્સ લોડ કરો',
      deleteConfirm: 'આ મટિરિયલ ડિલીટ કરવું છે?',
      toggleActive: 'સ્થિતિ બદલો',
    },
    invoices: {
      title: 'બધા બિલ',
      searchPlaceholder: 'બિલ નં., ગ્રાહક અથવા વાહનથી શોધો...',
      fromDate: 'તારીખથી',
      toDate: 'તારીખ સુધી',
      allCustomers: 'બધા ગ્રાહકો',
      allStatuses: 'બધી સ્થિતિ',
      cancelInvoice: 'બિલ રદ કરો',
      cancelReasonPrompt: 'બિલ રદ કરવાનું કારણ (નાણાકીય ઇતિહાસમાં સચવાશે):',
      cancelledLabel: 'રદ થયેલ',
      recordPayment: 'ચૂકવણી નોંધો',
    },
    payments: {
      title: 'ચૂકવણી',
      recordPayment: 'ચૂકવણી નોંધો',
      paymentAmount: 'ચૂકવણી રકમ (₹)',
      paymentDate: 'ચૂકવણી તારીખ',
      paymentMethod: 'ચૂકવણી પદ્ધતિ',
      selectInvoice: 'બિલ પસંદ કરો',
      outstandingInvoices: 'બાકી રકમ',
      methods: {
        cash: 'રોકડ (Cash)',
        upi: 'UPI',
        bank_transfer: 'બેંક ટ્રાન્સફર',
        other: 'અન્ય',
      },
      statuses: {
        paid: 'ચૂકવેલ',
        partially_paid: 'અંશતઃ ચૂકવેલ',
        unpaid: 'બાકી',
        cancelled: 'રદ થયેલ',
      },
    },
    reports: {
      title: 'રિપોર્ટ્સ',
      daily: 'દૈનિક વેચાણ',
      weekly: 'સાપ્તાહિક વેચાણ',
      monthly: 'માસિક વેચાણ',
      yearly: 'વાર્ષિક વેચાણ',
      customerWise: 'ગ્રાહક પ્રમાણે વેચાણ',
      materialWise: 'મટિરિયલ પ્રમાણે વેચાણ',
      pendingPayments: 'બાકી ચૂકવણી',
      paidInvoices: 'ચૂકવેલ બિલ',
      exportPdf: 'PDF એક્સપોર્ટ',
      exportExcel: 'Excel એક્સપોર્ટ',
      invoiceCount: 'બિલ',
      totalQty: 'કુલ જથ્થો',
      salesAmount: 'વેચાણ રકમ',
    },
    settings: {
      title: 'સેટિંગ્સ',
      businessProfile: 'વ્યવસાયની વિગતો',
      businessName: 'વ્યવસાયનું નામ',
      headerMantra: 'મથાળું મંત્ર',
      businessSubtitle: 'પેટા શીર્ષક',
      tagline: 'સેવાઓની વિગત',
      contactNumber: 'મોબાઇલ નંબર',
      businessAddress: 'સરનામું',
      gstin: 'GSTIN',
      signatureText: 'સહીનું નામ',
      uploadLogoLeft: 'ડાબો લોગો અપલોડ કરો',
      uploadLogoRight: 'જમણો લોગો અપલોડ કરો',
      uploadSignature: 'સહીનો ફોટો અપલોડ કરો',
      resetTemplateLogos: 'મૂળ ટેમ્પલેટ લોગો પુનઃસ્થાપિત કરો',
      invoiceConfiguration: 'બિલ સેટિંગ્સ',
      invoicePrefix: 'બિલ પ્રિફિક્સ',
      nextInvoiceNumber: 'આગળનો બિલ નંબર',
      defaultLanguage: 'ડિફોલ્ટ ભાષા',
      defaultPaymentTerms: 'ડિફોલ્ટ ચૂકવણી શરતો',
      defaultTaxPercent: 'ડિફોલ્ટ ટેક્સ (%)',
      saveSettings: 'સેટિંગ્સ સેવ કરો',
      savedMessage: 'સેટિંગ્સ સફળતાપૂર્વક સેવ થઈ ગયા છે.',
      backupRestore: 'બેકઅપ અને રીસ્ટોર',
      downloadBackup: 'JSON બેકઅપ ડાઉનલોડ કરો',
      restoreBackup: 'બેકઅપમાંથી રીસ્ટોર કરો',
      restoreNote: 'તમારા ગ્રાહકો, મટિરિયલ્સ, બિલ અને ચૂકવણીનો સંપૂર્ણ બેકઅપ રાખો.',
    },
    whatsapp: {
      modalTitle: 'WhatsApp પર બિલ શેર કરો',
      step1Hint: 'તમારા મૂળ બિલ ટેમ્પલેટ પ્રમાણે અંતિમ A4 PDF તૈયાર છે.',
      messagePreview: 'WhatsApp મેસેજ',
      shareNativePdf: 'PDF સીધું WhatsApp માં શેર કરો',
      openWhatsAppChat: 'WhatsApp ચેટ ખોલો',
      downloadPdfFirst: 'PDF ડાઉનલોડ કરો',
      honestNote: 'પર્સનલ WhatsApp માં વેબસાઇટ સીધું ફાઇલ જોડી શકતી નથી. Android મોબાઇલમાં "PDF સીધું WhatsApp માં શેર કરો" દબાવો. કમ્પ્યુટર પર પહેલા PDF ડાઉનલોડ કરો અને પછી ખુલેલી WhatsApp ચેટમાં જોડો.',
      nativeUnavailable: 'આ બ્રાઉઝરમાં સીધું PDF શેર સપોર્ટેડ નથી. નીચેથી PDF ડાઉનલોડ કરો અને WhatsApp ચેટમાં મેન્યુઅલી જોડો.',
    },
    template: {
      to: 'પ્રતિ:-',
      issueDate: 'બિલ તારીખ :',
      invoice: 'બિલ',
      descriptions: 'વિગત',
      price: 'ભાવ',
      qty: 'જથ્થો',
      total: 'કુલ',
      thankYou: 'પધારવા બદલ આભાર!',
      mobileNo: 'મોબાઇલ નં:',
      signature: 'સહી:',
    },
  },
};
