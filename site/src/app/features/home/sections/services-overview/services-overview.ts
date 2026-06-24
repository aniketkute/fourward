import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SectionLabelComponent } from '../../../../shared/components/section-label/section-label';

interface Service {
  num: string;
  title: string;
  desc: string;
  tags: string[];
}

@Component({
  selector: 'app-services-overview',
  imports: [RouterLink, SectionLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './services-overview.html',
  styleUrl: './services-overview.scss'
})
export class ServicesOverviewComponent {
  onCardMove(e: MouseEvent, card: HTMLElement): void {
    const r = card.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    const y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    card.style.transform = `perspective(600px) rotateY(${x * 6}deg) rotateX(${-y * 4}deg) translateZ(8px)`;
  }

  onCardLeave(card: HTMLElement): void {
    card.style.transform = '';
  }

  services: Service[] = [
    {
      num: '01',
      title: 'Brand Films',
      desc: 'Cinematic narratives that define who you are and why you matter — built for the long arc of brand memory.',
      tags: ['Direction', 'Cinematography', 'Post']
    },
    {
      num: '02',
      title: 'Campaign Production',
      desc: 'Full-service campaign execution from concept through delivery. Strategy, visuals, and story in one studio.',
      tags: ['Strategy', 'Production', 'Multi-format']
    },
    {
      num: '03',
      title: 'Editorial & Photography',
      desc: 'Still imagery with moving-image discipline — rich, intentional, impossible to ignore.',
      tags: ['Art Direction', 'Retouching', 'Licensing']
    },
    {
      num: '04',
      title: 'Identity Systems',
      desc: 'Visual identities that hold across every touchpoint, every format, every decade.',
      tags: ['Branding', 'Design', 'Guidelines']
    },
    {
      num: '05',
      title: 'Digital Experiences',
      desc: 'Interactive and digital productions that translate your world into screens without losing its soul.',
      tags: ['Web', 'Motion', 'Interactive']
    },
    {
      num: '06',
      title: 'Creative Direction',
      desc: 'A senior creative eye across your entire brand output — on retainer or per project.',
      tags: ['Consulting', 'Creative Lead', 'Review']
    }
  ];
}
