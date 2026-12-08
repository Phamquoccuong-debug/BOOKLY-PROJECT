import { HeroSection } from './components/HeroSection'
import { CategorySection } from './components/CategorySection'
import { FeaturedBooks } from './components/FeaturedBooks'
import { NewArrivals } from './components/NewArrivals'

export function Home() {
  return (
    <main className="flex-1 w-full bg-[#F8F8F5]">
      <HeroSection />
      <CategorySection />
      <FeaturedBooks />
      <NewArrivals />
    </main>
  )
}
