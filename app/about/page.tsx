'use client'

import Header from '../components/Header';
import Footer from '@/app/components/Footer'
import CTASection from '@/app/components/CTASection'

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      <Header />

      {/* Hero Section */}
      <section className="bg-gradient-to-r from-slate-900 to-slate-800 pt-24 pb-8 text-white sm:pb-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">About Us</p>
            <h1 className="mb-2 text-2xl font-bold sm:text-3xl md:text-4xl">Transform Zimbabwe</h1>
            <p className="text-sm text-slate-300 sm:text-base">Move Forward — Our Vision, Our Future</p>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section className="bg-white py-8 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-8 md:grid-cols-2 md:items-center md:gap-12">
            <div className="animate-fade-in-up">
              <p className="mb-4 text-sm leading-relaxed text-slate-700 sm:text-base">
                Transform Zimbabwe is a values-driven political party working to heal and renew the political, social, and economic fabric of our nation.
              </p>
              <p className="mb-4 text-sm font-semibold leading-relaxed text-slate-900 sm:text-base">
                We believe Zimbabwe can move forward when leaders and citizens live by honesty, trust, and integrity.
              </p>
              <p className="mb-4 text-sm leading-relaxed text-slate-700 sm:text-base">
                Founded in December 2013 under the leadership of Jacob Ngarivhume, Transform Zimbabwe grew out of Prayer Network Zimbabwe — a nationwide movement that planted the values of goodwill, accountability, and moral courage in communities across the country.
              </p>
              <p className="text-sm leading-relaxed text-slate-700 sm:text-base">
                Today we organise across all ten provinces to build inclusive politics, defend constitutional democracy, and make the country work for every Zimbabwean.
              </p>
            </div>

            <div className="animate-fade-in-up animate-delay-200">
              <div className="overflow-hidden rounded-lg">
                <img
                  src="/images/hero.png"
                  alt="Transform Zimbabwe"
                  className="h-auto w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Our Core Belief & Our Strength Section */}
      <section className="bg-white py-8 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="animate-fade-in-up rounded-lg bg-slate-50 p-4 sm:p-6">
              <h3 className="mb-3 text-lg font-bold text-slate-900 sm:text-xl">Our Core Belief</h3>
              <p className="text-sm leading-relaxed text-slate-700 sm:text-base">
                The foundation of a prosperous society is its values — honesty and kindness taught to our children, fidelity and decency lived by adults, goodwill shared in our communities, and the trust and integrity we expect of our leaders.
              </p>
            </div>

            <div className="animate-fade-in-up animate-delay-200">
              <h3 className="mb-4 text-lg font-bold text-slate-900 sm:text-xl">Our Strength</h3>
              <ul className="space-y-2.5 text-sm leading-relaxed text-slate-700 sm:text-base">
                <li className="flex items-start">
                  <span className="mr-2 mt-0.5 text-slate-900">•</span>
                  <span>We are rooted in communities of faith, youth, workers, women, and the diaspora.</span>
                </li>
                <li className="flex items-start">
                  <span className="mr-2 mt-0.5 text-slate-900">•</span>
                  <span>We organise through provincial structures covering all of Zimbabwe.</span>
                </li>
                <li className="flex items-start">
                  <span className="mr-2 mt-0.5 text-slate-900">•</span>
                  <span>We combine values-based leadership with practical policy and civic action.</span>
                </li>
                <li className="flex items-start">
                  <span className="mr-2 mt-0.5 text-slate-900">•</span>
                  <span>We welcome citizens ready to help make the country work.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* What We Stand For & Vision */}
      <section className="bg-white py-8 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="animate-fade-in-up rounded-lg border-2 border-slate-200 bg-white p-4 sm:p-6">
              <h3 className="mb-4 text-lg font-bold text-slate-900 sm:text-xl">What We Stand For</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-start">
                  <span className="mr-2 mt-0.5 text-slate-900">✓</span>
                  <span className="text-sm text-slate-700 sm:text-base">Integrity and accountable leadership</span>
                </div>
                <div className="flex items-start">
                  <span className="mr-2 mt-0.5 text-slate-900">✓</span>
                  <span className="text-sm text-slate-700 sm:text-base">Constitutional democracy</span>
                </div>
                <div className="flex items-start">
                  <span className="mr-2 mt-0.5 text-slate-900">✓</span>
                  <span className="text-sm text-slate-700 sm:text-base">Free, fair, and credible elections</span>
                </div>
                <div className="flex items-start">
                  <span className="mr-2 mt-0.5 text-slate-900">✓</span>
                  <span className="text-sm text-slate-700 sm:text-base">Inclusive, peaceful politics</span>
                </div>
                <div className="flex items-start sm:col-span-2">
                  <span className="mr-2 mt-0.5 text-slate-900">✓</span>
                  <span className="text-sm text-slate-700 sm:text-base">National renewal grounded in shared values</span>
                </div>
              </div>
            </div>

            <div className="animate-fade-in-up animate-delay-200 rounded-lg bg-slate-900 p-4 text-white sm:p-6">
              <h3 className="mb-3 text-lg font-bold sm:text-xl">Our Vision</h3>
              <p className="mb-3 text-sm leading-relaxed text-slate-200 sm:text-base">
                A Zimbabwe that moves forward — where citizens trust their leaders, communities thrive, and the country works for everyone.
              </p>
              <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
                <strong>Transform Zimbabwe is about building a new culture of politics.</strong>
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-200 sm:text-base">
                <strong>Let us together make the country work.</strong>
              </p>
            </div>
          </div>
        </div>
      </section>

      <CTASection />
      <Footer />
    </main>
  );
}
