import { Component, ChangeDetectionStrategy } from '@angular/core';
import { SectionLabelComponent } from '../../shared/components/section-label/section-label';
import { BtnComponent } from '../../shared/components/btn/btn';

@Component({
  selector: 'app-services',
  imports: [SectionLabelComponent, BtnComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './services.html',
  styleUrl: './services.scss'
})
export class ServicesComponent {
  readonly whatsappUrl = 'https://wa.me/1234567890?text=Hi%2C%20I%27d%20like%20to%20start%20a%20project%20with%20FOURWARD.';

  categories = [
    {
      id: 'film',
      num: '01',
      title: 'Film & Motion',
      desc: 'Brand films, campaign videos, social content, and documentary-style pieces. Every frame is considered. Every cut is intentional.',
      deliverables: ['Brand Films', 'Campaign Videos', 'Social Reels', 'Documentary', 'Motion Graphics', 'Color Grading'],
    },
    {
      id: 'photography',
      num: '02',
      title: 'Photography & Editorial',
      desc: 'Still imagery that holds the weight of a moving picture. Product, portrait, lifestyle, and editorial with cinematic discipline.',
      deliverables: ['Product Photography', 'Editorial', 'Lifestyle', 'Portrait', 'Retouching', 'Art Direction'],
    },
    {
      id: 'identity',
      num: '03',
      title: 'Brand Identity',
      desc: 'Visual identity systems designed to last — logo, typography, color, and guidelines that live across every touchpoint.',
      deliverables: ['Logo Design', 'Typography', 'Color Systems', 'Brand Guidelines', 'Packaging', 'Collateral'],
    },
    {
      id: 'digital',
      num: '04',
      title: 'Digital & Interactive',
      desc: 'Websites, digital experiences, and interactive productions that carry the brand\'s soul into the screen.',
      deliverables: ['Web Design', 'Web Development', 'Digital Campaigns', 'Interactive Experiences', 'Motion Design'],
    },
    {
      id: 'direction',
      num: '05',
      title: 'Creative Direction',
      desc: 'A senior creative eye available on retainer or per project — steering, reviewing, and elevating your entire output.',
      deliverables: ['Creative Strategy', 'Campaign Concepts', 'Creative Reviews', 'Talent Direction', 'Brand Audits'],
    },
  ];
}
