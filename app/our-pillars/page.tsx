'use client'

import Header from '../components/Header'
import Footer from '@/app/components/Footer'
import CTASection from '@/app/components/CTASection'

const pillars = [
  {
    number: '01',
    title: 'Creating a New Culture of Politics',
    body: 'Responsible government begins with democratic political culture. A new culture of politics starts with inner transformation — making trust, tolerance, and integrity a way of thinking, behaving, and living — so we become worthy role models for our families, communities, and nation.',
  },
  {
    number: '02',
    title: 'Strong and Principled Leadership',
    body: 'Leaders must uphold human values, human rights, democracy, and the rule of law; be held to account through transparent checks and balances; and be chosen freely, fairly, and without fear. We cultivate leaders who serve the people, lead by example, and inspire respect.',
  },
  {
    number: '03',
    title: 'Good Governance',
    body: 'We deepen democracy through separation of powers and institutions — especially the police and judiciary — that serve every citizen impartially. Just laws, respect for the rule of law, and human rights under international law are the foundation of good governance.',
  },
  {
    number: '04',
    title: 'Building a Competitive Economy',
    body: 'Prosperity comes from an inclusive, competitive economy driven by productivity, investment, and strong businesses that create jobs. Markets that allocate resources efficiently — with property rights and an entrepreneurial private sector — are how we grow and meet demand.',
  },
  {
    number: '05',
    title: 'Empowering Citizens',
    body: 'Empowerment means every Zimbabwean has the opportunity to realise their full potential and earn enough to care for themselves and their families — through decent education, property rights, and fair markets open to all.',
  },
]

export default function OurPillarsPage() {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      <Header />

      <section className="bg-gradient-to-r from-slate-900 to-slate-800 pt-24 pb-8 text-white sm:pb-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
              What We Stand On
            </p>
            <h1 className="mb-2 text-2xl font-bold sm:text-3xl md:text-4xl">Our Pillars</h1>
            <p className="mx-auto max-w-3xl text-sm text-slate-300 sm:text-base">
              Five pillars for national renewal and responsible government.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-white py-10 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="space-y-6 sm:space-y-8">
            {pillars.map((pillar) => (
              <article
                key={pillar.number}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-7"
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-display text-sm font-bold tracking-wider text-[#1456c4]">
                    {pillar.number}
                  </span>
                  <h2 className="text-lg font-bold text-slate-900 sm:text-xl">{pillar.title}</h2>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-700 sm:text-base">
                  {pillar.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <CTASection />
      <Footer />
    </main>
  )
}
