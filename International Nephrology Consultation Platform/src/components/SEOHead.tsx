import React, { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';

interface SEOHeadProps {
  title?: string;
  description?: string;
  keywords?: string;
  canonical?: string;
  ogImage?: string;
  ogType?: string;
  author?: string;
  schema?: any;
}

const SEOHead: React.FC<SEOHeadProps> = ({
  title = 'NephroConsult | Online Nephrologist & Kidney Specialist — 1st Consultation FREE',
  description = 'Consult Senior Nephrologist Dr. Ilango S. Prakasam (MBBS, MD, DM Nephrology) via 1-on-1 Google Meet video call or upload creatinine & urine reports for Doctor Chat. 1st Video Consultation & 1st Doctor Chat FREE.',
  keywords = 'online nephrologist consultation, kidney specialist doctor, Dr Ilango S Prakasam, chronic kidney disease treatment, creatinine report review, digital kidney prescription, free first kidney consultation',
  canonical,
  ogImage = 'https://nephroconsultation.com/og-image.png',
  ogType = 'website',
  author = 'Dr. Ilango S. Prakasam',
  schema = null
}) => {
  const resolvedCanonical =
    canonical ||
    (typeof window !== 'undefined'
      ? `https://nephroconsultation.com${window.location.pathname === '/' ? '/' : window.location.pathname}`
      : 'https://nephroconsultation.com/');

  const defaultSchema = {
    "@context": "https://schema.org",
    "@type": ["MedicalClinic", "MedicalBusiness"],
    "name": "NephroConsult — Dr. Ilango S. Prakasam Online Nephrology Clinic",
    "description": description,
    "url": resolvedCanonical,
    "email": "suyambu54321@gmail.com",
    "logo": "https://nephroconsultation.com/logo.svg",
    "image": ogImage,
    "areaServed": ["IN", "US", "GB", "AE", "SG", "AU", "CA"],
    "sameAs": [
      "https://www.instagram.com/nephroconsult",
      "https://www.linkedin.com/in/llango-suyamprakasam-65609624"
    ],
    "medicalSpecialty": [
      {
        "@type": "MedicalSpecialty",
        "name": "Nephrology",
        "url": "https://schema.org/Nephrology"
      }
    ],
    "hasOfferCatalog": {
      "@type": "OfferCatalog",
      "name": "Nephrology Consultation Services",
      "itemListElement": [
        {
          "@type": "Offer",
          "itemOffered": {
            "@type": "Service",
            "name": "1-on-1 Video Consultation (45 Min)",
            "description": "Comprehensive kidney health assessment, detailed medical history review, and personalized treatment plan via secure video call. 1st consultation 100% free for new patients."
          }
        },
        {
          "@type": "Offer",
          "itemOffered": {
            "@type": "Service",
            "name": "Upload Files & Chat with Doctor",
            "description": "Upload lab reports, scans, and health records for Dr. Ilango to review with personalized clinical chat advice and digital prescription."
          }
        }
      ]
    },
    "employee": {
      "@type": "Person",
      "name": "Dr. Ilango S. Prakasam",
      "jobTitle": "Consultant Nephrologist",
      "description": "MBBS, MD (Medicine), DM (Nephrology)",
      "alumniOf": {
        "@type": "EducationalOrganization",
        "name": "Medical Institution"
      },
      "memberOf": {
        "@type": "Organization",
        "name": "Indian Society of Nephrology"
      }
    },
    "availableService": [
      {
        "@type": "MedicalProcedure",
        "name": "Chronic Kidney Disease Management",
        "procedureType": "Treatment Planning",
        "description": "Comprehensive CKD staging, treatment planning, and progression monitoring"
      },
      {
        "@type": "MedicalProcedure", 
        "name": "Dialysis Planning and Guidance",
        "procedureType": "Treatment Planning",
        "description": "Hemodialysis and peritoneal dialysis preparation, access planning, and ongoing management"
      },
      {
        "@type": "MedicalProcedure",
        "name": "Kidney Transplant Counseling",
        "procedureType": "Consultation",
        "description": "Pre-transplant evaluation, donor matching guidance, and post-transplant care planning"
      },
      {
        "@type": "MedicalProcedure",
        "name": "Acute Kidney Injury Treatment",
        "procedureType": "Emergency Care",
        "description": "Rapid assessment and treatment of sudden kidney function decline"
      },
      {
        "@type": "MedicalProcedure",
        "name": "Diabetic Nephropathy Management",
        "procedureType": "Specialized Care",
        "description": "Treatment of diabetes-related kidney complications and progression prevention"
      },
      {
        "@type": "MedicalProcedure",
        "name": "Hypertensive Nephrosclerosis Treatment",
        "procedureType": "Specialized Care", 
        "description": "Management of high blood pressure-related kidney damage"
      },
      {
        "@type": "MedicalProcedure",
        "name": "Glomerulonephritis Treatment",
        "procedureType": "Specialized Care",
        "description": "Treatment of kidney inflammation and immune-mediated kidney diseases"
      },
      {
        "@type": "MedicalProcedure",
        "name": "Kidney Stone Management",
        "procedureType": "Treatment Planning",
        "description": "Prevention, treatment, and dietary counseling for kidney stones"
      },
      {
        "@type": "MedicalProcedure",
        "name": "Electrolyte Disorder Management", 
        "procedureType": "Treatment Planning",
        "description": "Treatment of sodium, potassium, calcium, and phosphorus imbalances"
      },
      {
        "@type": "MedicalProcedure",
        "name": "Kidney Function Assessment",
        "procedureType": "Diagnostic",
        "description": "GFR calculation, creatinine analysis, and comprehensive kidney function evaluation"
      }
    ]
  };

  const finalSchema = schema || defaultSchema;

  useEffect(() => {
    const links = Array.from(document.querySelectorAll('link[rel="canonical"]'));
    if (links.length === 0) {
      const link = document.createElement('link');
      link.rel = 'canonical';
      link.href = resolvedCanonical;
      document.head.appendChild(link);
      return;
    }
    links[0].setAttribute('href', resolvedCanonical);
    links.slice(1).forEach((dup) => dup.remove());
  }, [resolvedCanonical]);

  return (
    <Helmet>
      {/* Primary Meta Tags */}
      <title>{title}</title>
      <meta name="title" content={title} />
      <meta name="description" content={description} />
      <meta name="keywords" content={keywords} />
      <meta name="author" content={author} />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <meta name="robots" content="index, follow" />
      <meta name="language" content="English" />
      <meta name="revisit-after" content="7 days" />
      <link rel="canonical" href={resolvedCanonical} />

      {/* Open Graph / Facebook */}
      <meta property="og:type" content={ogType} />
      <meta property="og:url" content={resolvedCanonical} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:site_name" content="NephroConsult" />
      <meta property="og:locale" content="en_US" />

      {/* Twitter */}
      <meta property="twitter:card" content="summary_large_image" />
      <meta property="twitter:url" content={resolvedCanonical} />
      <meta property="twitter:title" content={title} />
      <meta property="twitter:description" content={description} />
      <meta property="twitter:image" content={ogImage} />

      {/* Additional SEO Tags */}
      <meta name="theme-color" content="#006f6f" />
      <meta name="mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-status-bar-style" content="default" />
      <meta name="apple-mobile-web-app-title" content="NephroConsult" />
      
      {/* Structured Data */}
      <script type="application/ld+json">
        {JSON.stringify(finalSchema)}
      </script>
    </Helmet>
  );
};

export default SEOHead;
